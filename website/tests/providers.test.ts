import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BillRefused, paymentConfig, verifyCallback, verifiedTransaction, amountSen, createBill } from '../lib/providers/toyyibpay.ts';

test('payment test modes fail closed in production and require local opt-in', () => {
  for (const mode of ['fake', 'sandbox']) assert.throws(() => paymentConfig({ NODE_ENV: 'production', PAYMENT_PROVIDER_MODE: mode }));
  assert.throws(() => paymentConfig({ PAYMENT_PROVIDER_MODE: 'fake' }));
  assert.equal(paymentConfig({ PAYMENT_PROVIDER_MODE: 'fake', ALLOW_LOCAL_FAKE_PROVIDERS: 'true' }).mode, 'fake');
});
test('callback requires authentic signature, unique fields and accepted state', () => {
  const fields = new URLSearchParams({ status: '1', order_id: 'order', refno: 'ref', billcode: 'bill', amount: '150.00', hash: createHash('md5').update('secret1orderrefok').digest('hex') });
  assert.equal(verifyCallback(fields, 'secret'), true);
  assert.equal(verifyCallback(fields, 'wrong'), false);
  fields.append('amount', '1.00');
  assert.equal(verifyCallback(fields, 'secret'), false);
});
test('hosted sandbox requires preview and a separate database', () => {
  const env = { NODE_ENV: 'production', VERCEL_ENV: 'preview', APP_ENV: 'sandbox', PAYMENT_PROVIDER_MODE: 'sandbox', DATA_API_URL: 'https://test.example.test', SANDBOX_DATA_API_URL: 'https://test.example.test', PRODUCTION_DATA_API_URL: 'https://live.example.test', TOYYIBPAY_SECRET_KEY: 'test', TOYYIBPAY_CATEGORY_CODE: 'test' };
  assert.equal(paymentConfig(env).baseUrl, 'https://dev.toyyibpay.com');
  for (const override of [{ VERCEL_ENV: 'production' }, { DATA_API_URL: env.PRODUCTION_DATA_API_URL }, { PRODUCTION_DATA_API_URL: env.SANDBOX_DATA_API_URL }, { APP_ENV: '' }, { PAYMENT_PROVIDER_MODE: 'live' }, { PAYMENT_PROVIDER_MODE: 'fake' }]) assert.throws(() => paymentConfig({ ...env, ...override }));
});
test('provider reconciliation binds paid state to external order and exact amount', () => {
  const row = { billpaymentStatus: '1', billExternalReferenceNo: 'order', billpaymentAmount: '150.00', billpaymentInvoiceNo: 'ref_1' };
  assert.equal(verifiedTransaction([row], 'order', 15000)?.reference, 'ref_1');
  assert.throws(() => verifiedTransaction([row], 'other', 15000));
  assert.throws(() => verifiedTransaction([row], 'order', 14999));
  assert.equal(verifiedTransaction([{ ...row, billpaymentStatus: '3' }], 'order', 15000), null);
  for (const amount of ['1e3', '-1', '1.001', '', null]) assert.throws(() => amountSen(amount));
});
test('fake checkout uses canonical customer order route', async () => {
  const result = await createBill(paymentConfig({ PAYMENT_PROVIDER_MODE: 'fake', ALLOW_LOCAL_FAKE_PROVIDERS: 'true' }), { id: 'order', amount_sen: 15000, owner_name: 'Test', email: 'test@example.test', phone: '60123456789' });
  assert.equal(result.checkoutUrl, 'http://localhost:3000/order/?order=order&payment=local_test');
});
test('checkout offers online banking and DuitNow QR, never cards, and the workshop pays the fees', async () => {
  const original = globalThis.fetch;
  const order = { id: 'order', amount_sen: 15000, owner_name: 'Test', email: 'test@example.test', phone: '60123456789' };
  const env = { TOYYIBPAY_SECRET_KEY: 'test', TOYYIBPAY_CATEGORY_CODE: 'test', APP_URL: 'https://eplate.my' };
  let sent = new URLSearchParams();
  globalThis.fetch = async (_url, init) => { sent = init?.body as URLSearchParams; return Response.json([{ BillCode: 'bill1' }]); };
  try {
    await createBill(paymentConfig(env), order);
    assert.deepEqual([sent.get('billPaymentChannel'), sent.get('billChargeToCustomer'), sent.get('billAmount'), sent.get('enableDuitNowQR')], ['0', '', '15000', null]);
    await createBill(paymentConfig({ ...env, TOYYIBPAY_DUITNOW_QR: 'true' }), order);
    assert.deepEqual([sent.get('billPaymentChannel'), sent.get('enableDuitNowQR'), sent.get('chargeDuitNowQR')], ['0', '1', '0']);
  } finally { globalThis.fetch = original; }
});
test('a clear refusal is told apart from an unknown result, and DuitNow QR is dropped while it is off', async () => {
  const original = globalThis.fetch;
  const order = { id: 'order', amount_sen: 16800, owner_name: 'Test', email: 'test@example.test', phone: '60123456789' };
  const config = paymentConfig({ TOYYIBPAY_SECRET_KEY: ' test\n', TOYYIBPAY_CATEGORY_CODE: 'test ', APP_URL: 'https://eplate.my', TOYYIBPAY_DUITNOW_QR: 'true' });
  assert.deepEqual([config.secret, config.category], ['test', 'test']);
  const reply = (...bodies: string[]) => { globalThis.fetch = async () => new Response(bodies.length > 1 ? bodies.shift() : bodies[0]); return createBill(config, order); };
  try {
    await assert.rejects(reply('[KEY-DID-NOT-EXIST]'), new BillRefused('KEY-DID-NOT-EXIST'));
    await assert.rejects(reply('{"status":"error","msg":"billPhone format is invalid"}'), new BillRefused('billPhone format is invalid'));
    for (const unclear of ['[FALSE]', 'oops', '[]']) await assert.rejects(reply(unclear), (error: Error) => !(error instanceof BillRefused));
    assert.equal((await reply('{"status":"error","msg":"DuitNow QR is not activated for your account. Please contact admin to register your POS ID."}', '[{"BillCode":"bill1"}]')).billCode, 'bill1');
  } finally { globalThis.fetch = original; }
});
