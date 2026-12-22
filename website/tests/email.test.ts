import test from 'node:test';
import assert from 'node:assert/strict';
import { customerEvents, staffEvents, emailContent, NotificationSendError, sendEmail } from '../lib/providers/email.ts';

const order = { id: '11111111-1111-4111-8111-111111111111', plate: 'JB 2026 J', geranToken: 'code', appointmentAt: '2027-01-05T02:30:00Z', workshop: { name: 'Workshop', address: 'Johor Bahru' }, origin: 'https://eplate.my' };
const env = { RESEND_API_KEY: 'test', EMAIL_FROM: 'eplate.my <noreply@eplate.my>' };
const input = { id: 'outbox-id', to: 'customer@example.test', content: emailContent('order_received', order) };
async function withFetch(fake: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = fake;
  try { await run(); } finally { globalThis.fetch = original; }
}

test('every event has an email that links to the right page', () => {
  for (const event of customerEvents) assert.ok(emailContent(event, order).text.includes(event.startsWith('geran_') ? `https://eplate.my/order/geran/?order=${order.id}#code` : `https://eplate.my/order/?order=${order.id}`), event);
  for (const event of staffEvents) assert.ok(emailContent(event, order).text.includes(`https://eplate.my/admin/orders/${order.id}/`), event);
  assert.throws(() => emailContent('other', order), /UNKNOWN_EMAIL_EVENT/);
});
test('fitting emails show Malaysia time and the workshop', () => {
  for (const event of ['appointment_confirmed', 'appointment_changed']) {
    const { text } = emailContent(event, order);
    assert.match(text, /Tuesday,? 5 January 2027/);
    assert.match(text, /10:30/);
    assert.match(text, /Johor Bahru/);
  }
});
test('customer text is escaped in the HTML', () => {
  assert.ok(!emailContent('order_received', { ...order, plate: '<img src=x>' }).html.includes('<img'));
});
test('email sends once with the outbox id as the idempotency key', async () => {
  let sent: RequestInit | undefined;
  await withFetch(async (_url, init) => { sent = init; return Response.json({ id: 'email_1' }); }, async () => {
    assert.equal(await sendEmail(input, env), 'email_1');
  });
  assert.equal(new Headers(sent?.headers).get('Idempotency-Key'), 'outbox-id');
  assert.deepEqual(JSON.parse(String(sent?.body)).to, ['customer@example.test']);
});
test('email retries temporary failures and stops on permanent ones', async () => {
  const cases: [typeof fetch, boolean][] = [
    [async () => new Response('{}', { status: 429 }), true],
    [async () => new Response('bad gateway', { status: 502 }), true],
    [async () => { throw new Error('network'); }, true],
    [async () => Response.json({ name: 'concurrent_idempotent_requests' }, { status: 409 }), true],
    [async () => Response.json({ name: 'invalid_idempotent_request' }, { status: 409 }), false],
    [async () => new Response('{}', { status: 422 }), false]
  ];
  for (const [fake, retryable] of cases) await withFetch(fake, () => assert.rejects(sendEmail(input, env), (error: unknown) => error instanceof NotificationSendError && error.retryable === retryable));
});
test('email fails closed without settings, with a bad address, or in fake mode on production', async () => {
  await assert.rejects(sendEmail(input, {}), /PROVIDER_CONFIG/);
  await assert.rejects(sendEmail({ ...input, to: 'a@b.test, c@d.test' }, env), /INVALID_EMAIL/);
  await assert.rejects(sendEmail(input, { EMAIL_PROVIDER_MODE: 'fake', ALLOW_LOCAL_FAKE_PROVIDERS: 'true', NODE_ENV: 'production' }), /FAKE_FORBIDDEN/);
});
test('replacement emails name the part and read correctly', () => {
  const say = (event: string, item: 'set' | 'rfid' | 'rfid_rear') => emailContent(event, { ...order, item });
  assert.match(say('plate_arrived', 'rfid').subject, /^Your sticker is here/);
  assert.match(say('plate_arrived', 'rfid_rear').text, /Your plate and sticker have reached our workshop.*have them fitted/);
  assert.match(say('staff_order_paid', 'rfid_rear').text, /Order: Replacement RFID sticker and rear plate/);
  assert.match(say('plate_arrived', 'set').subject, /^Your plates are here/);
});
