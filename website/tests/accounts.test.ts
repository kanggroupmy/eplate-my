import test from 'node:test';
import assert from 'node:assert/strict';
import { testDb } from './sqlite.ts';
import { choosePassword, cleanName, linksForPlate, createSignInToken, enterPassword, passwordProblem, saveName, sessionUser, signIn, signOut, withinLimit } from '../lib/accounts.ts';
import { claimMessages, finishMessage, MAX_ATTEMPTS, retryDelay } from '../lib/outbox.ts';

test('a sign-in link works once, then the session identifies the user until sign-out', async () => {
  const db = testDb(), link = await createSignInToken(db, 'a@example.test');
  const sessions = await Promise.all([signIn(db, link), signIn(db, link)]);
  const session = sessions.find(Boolean);
  assert.equal(sessions.filter(Boolean).length, 1);
  const user = await sessionUser(db, session);
  assert.equal(user?.role, 'customer');
  const again = await signIn(db, await createSignInToken(db, 'a@example.test'));
  assert.equal((await sessionUser(db, again))?.id, user?.id);
  await signOut(db, session);
  assert.equal(await sessionUser(db, session), null);
  assert.ok(await sessionUser(db, again));
});
test('staff need the emailed link and the password, on every device', async () => {
  const db = testDb(), open = async () => (await signIn(db, await createSignInToken(db, 'a@example.test')))!;
  const first = await open(), who = async (session: string) => (await sessionUser(db, session))!;
  assert.equal(await choosePassword(db, await who(first), first, 'green kettle on tuesday', undefined), false, 'customers cannot set one');
  db.raw.prepare("INSERT INTO staff(user_id,role) VALUES(?,'admin')").run((await who(first)).id);
  assert.deepEqual([(await who(first)).role, (await who(first)).staffRole, (await who(first)).hasPassword], ['customer', 'admin', false]);
  assert.equal(await enterPassword(db, await who(first), first, ''), false, 'no password yet opens nothing');
  const unset = await who(first);
  assert.equal(await choosePassword(db, unset, first, 'green kettle on tuesday', undefined), true);
  assert.equal((await who(first)).role, 'admin');
  assert.equal(await choosePassword(db, unset, first, 'someone else was slower', undefined), false, 'the first password is set only once');
  assert.ok(!JSON.stringify(db.raw.prepare('SELECT * FROM staff').all()).includes('kettle'));

  const second = await open();
  assert.equal((await who(second)).role, 'customer', 'the link alone is not enough');
  for (const wrong of ['Green kettle on tuesday', '', null, 'x'.repeat(500)]) assert.equal(await enterPassword(db, await who(second), second, wrong), false);
  assert.equal((await who(second)).role, 'customer');
  assert.equal(await enterPassword(db, await who(second), second, 'green kettle on tuesday'), true);
  assert.equal((await who(second)).role, 'admin');

  assert.equal(await choosePassword(db, await who(second), second, 'blue teapot on friday', 'wrong'), false);
  assert.equal(await choosePassword(db, await who(second), second, 'blue teapot on friday', 'green kettle on tuesday'), true);
  assert.deepEqual([(await who(first)).role, (await who(second)).role], ['customer', 'admin'], 'a new password locks other devices');
  assert.equal(await enterPassword(db, await who(first), first, 'green kettle on tuesday'), false);

  db.raw.exec("UPDATE sessions SET staff_until='2020-01-01T00:00:00.000Z'");
  assert.equal((await who(second)).role, 'customer', 'asks again after some hours');
  db.raw.exec('UPDATE staff SET password_hash=NULL');
  assert.equal(await enterPassword(db, await who(second), second, 'blue teapot on friday'), false);
});
test('weak passwords are refused', () => {
  for (const weak of ['', 'short', 'aaaaaaaaaaaaaaaa', 'eplate1234567', '1automotoring!', 'x'.repeat(201), null]) assert.ok(passwordProblem(weak));
  assert.equal(passwordProblem('green kettle on tuesday'), null);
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
test('the name typed at sign-up is saved once the link is opened, and never replaced by a stranger', async () => {
  const db = testDb(), open = async (name: string | null) => (await sessionUser(db, await signIn(db, await createSignInToken(db, 'a@example.test', name))))!;
  await createSignInToken(db, 'a@example.test', 'Unopened');
  assert.equal(db.raw.prepare('SELECT count(*) AS n FROM users').get()?.n, 0);
  assert.equal((await open(null)).name, null);
  assert.equal((await open('Siti')).name, 'Siti');
  const user = await open('Someone Else');
  assert.equal(user.name, 'Siti');
  await saveName(db, user.id, 'Kak Siti');
  assert.equal((await open(null)).name, 'Kak Siti');
  for (const name of ['Siti', ' Mr.  Tan ', 'Kumar a/l Raj', '陈伟', 'Nur-Ain', "D'Cruz"]) assert.ok(cleanName(name), name);
  for (const name of ['', ' ', 'evil.com', '<b>', '012345', 'x'.repeat(41), null, 'https://a']) assert.equal(cleanName(name), null, String(name));
});
test('a plate finds the order link for those who ordered it, within limits', async () => {
  const db = testDb(), key = (value: string) => value;
  const account = (id: string) => db.raw.prepare("INSERT INTO users(id,email,created_at) VALUES(?,?,'2026-01-01')").run(id, `${id}@example.test`);
  const order = (id: string, user: string, at: string, plate = 'JB 2026 J') => db.raw.prepare("INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,price_sen,created_at,updated_at) VALUES(?,?,'payment_pending',?,'BYD','2026-01-01','A','60123456789','901010101010',16800,?,?)").run(id, user, plate, at, at);
  for (const id of ['owner', 's1', 's2', 's3']) account(id);
  order('old', 'owner', '2026-01-01'); order('new', 'owner', '2026-01-02');
  db.raw.prepare("INSERT INTO payments(id,order_id,kind,amount_sen,status,created_at) VALUES('p','old','order',16800,'verified','2026-01-01')").run();
  for (const [index, id] of ['s1', 's2', 's3'].entries()) order(`o-${id}`, id, `2026-02-0${index + 1}`);
  const links = await linksForPlate(db, 'JB2026J', key);
  assert.deepEqual(links.map(({ email, order: id }) => [email, id]), [['owner@example.test', 'new'], ['s3@example.test', 'o-s3'], ['s2@example.test', 'o-s2']]);
  const user = await sessionUser(db, await signIn(db, links[0].link));
  assert.equal(user?.email, 'owner@example.test');
  assert.deepEqual(await linksForPlate(db, 'JB2026J', key), []);
  const wait = () => db.raw.exec("UPDATE rate_limits SET reset_at='2020-01-01' WHERE key LIKE 'plate:900:%'");
  for (const expected of [3, 3, 0]) { wait(); assert.equal((await linksForPlate(db, 'JB2026J', key)).length, expected); }
  // Many cars on one account cannot fill its inbox either.
  for (let index = 0; index < 5; index++) order(`c${index}`, 'owner', '2026-03-01', `JCC ${index}`);
  let sent = 0;
  for (let index = 0; index < 5; index++) sent += (await linksForPlate(db, `JCC${index}`, key)).length;
  assert.equal(sent, 3);
  assert.deepEqual(await linksForPlate(db, 'ZZ1', key), []);
});
