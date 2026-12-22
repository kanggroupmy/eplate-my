import test from 'node:test';
import assert from 'node:assert/strict';
import { testDb } from './sqlite.ts';
import { createSignInToken, sessionUser, signIn, signOut, withinLimit } from '../lib/accounts.ts';
import { claimMessages, finishMessage, MAX_ATTEMPTS, retryDelay } from '../lib/outbox.ts';

test('a sign-in link works once, then the session identifies the user until sign-out', async () => {
  const db = testDb(), link = await createSignInToken(db, 'a@example.test');
  const sessions = await Promise.all([signIn(db, link), signIn(db, link)]);
  const session = sessions.find(Boolean);
  assert.equal(sessions.filter(Boolean).length, 1);
  const user = await sessionUser(db, session);
  assert.equal(user?.role, 'customer');
  db.raw.prepare("INSERT INTO staff(user_id,role) VALUES(?,'admin')").run(user!.id);
  assert.equal((await sessionUser(db, session))?.role, 'admin');
  const again = await signIn(db, await createSignInToken(db, 'a@example.test'));
  assert.equal((await sessionUser(db, again))?.id, user?.id);
  await signOut(db, session);
  assert.equal(await sessionUser(db, session), null);
  assert.ok(await sessionUser(db, again));
});
test('expired, altered and missing tokens are refused, and only hashes are stored', async () => {
  const db = testDb(), link = await createSignInToken(db, 'a@example.test');
  assert.ok(!JSON.stringify(db.raw.prepare('SELECT * FROM login_tokens').all()).includes(link));
  for (const bad of [null, '', 'x', `${link.slice(1)}A`, { link }]) assert.equal(await signIn(db, bad), null);
  db.raw.exec("UPDATE login_tokens SET expires_at='2020-01-01T00:00:00.000Z'");
  assert.equal(await signIn(db, link), null);
  const session = await signIn(db, await createSignInToken(db, 'a@example.test'));
  db.raw.exec("UPDATE sessions SET expires_at='2020-01-01T00:00:00.000Z'");
  assert.equal(await sessionUser(db, session), null);
});
test('rate limits count, then reset after the window', async () => {
  const db = testDb();
  assert.deepEqual([await withinLimit(db, 'k', 2, 60), await withinLimit(db, 'k', 2, 60), await withinLimit(db, 'k', 2, 60), await withinLimit(db, 'other', 2, 60)], [true, true, false, true]);
  db.raw.exec("UPDATE rate_limits SET reset_at='2020-01-01T00:00:00.000Z'");
  assert.equal(await withinLimit(db, 'k', 2, 60), true);
});
test('each email is claimed by one sender, retried, then given up', async () => {
  const db = testDb();
  db.raw.exec("INSERT INTO users(id,email,created_at) VALUES('u','u@example.test','x'); INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,price_sen,created_at,updated_at) VALUES('o','u','draft','A1','BYD','2026-01-01','n','p','i',15000,'x','x'); INSERT INTO notification_outbox(id,order_id,event,next_attempt_at,created_at) VALUES('m','o','order_received','2020-01-01','x')");
  const claims = (await Promise.all([claimMessages(db, 5), claimMessages(db, 5)])).flat();
  assert.equal(claims.length, 1);
  assert.equal(await finishMessage(db, { ...claims[0], lease_token: 'old' }, { messageId: 'x' }), false);
  assert.equal(await finishMessage(db, claims[0], { error: 'HTTP_429', retryable: true }), true);
  assert.equal((await claimMessages(db, 5)).length, 0, 'waits before retrying');
  // A sender that stopped halfway is taken over after ten minutes.
  db.raw.exec("UPDATE notification_outbox SET status='processing',locked_at='2020-01-01',next_attempt_at='2020-01-01'");
  const [retry] = await claimMessages(db, 5);
  assert.equal(retry.attempts, 2);
  await finishMessage(db, { ...retry, attempts: MAX_ATTEMPTS }, { error: 'HTTP_500', retryable: true });
  assert.equal(db.raw.prepare('SELECT status FROM notification_outbox').get()?.status, 'failed');
  const total = Array.from({ length: MAX_ATTEMPTS }, (_, index) => retryDelay(index + 1)).reduce((sum, delay) => sum + delay);
  assert.ok(total < 24 * 3600, 'all attempts fit inside Resend’s 24-hour memory');
});
