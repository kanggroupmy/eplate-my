import { createHash, timingSafeEqual } from 'node:crypto';
import { ITEMS, type Item } from '../domain.ts';

export type PaymentConfig = { mode: 'live' | 'sandbox' | 'fake'; baseUrl: string; secret: string; category: string; origin: string; duitnowQr: boolean };
export function paymentConfig(env: Record<string, string | undefined> = process.env): PaymentConfig {
  const mode = env.PAYMENT_PROVIDER_MODE || 'live';
  if (!['live', 'sandbox', 'fake'].includes(mode)) throw new Error('Invalid payment mode');
  const isolatedPreview = env.VERCEL_ENV === 'preview' && env.APP_ENV === 'sandbox'
    && !!env.SANDBOX_DATA_API_URL && !!env.PRODUCTION_DATA_API_URL
    && env.DATA_API_URL === env.SANDBOX_DATA_API_URL
    && env.SANDBOX_DATA_API_URL !== env.PRODUCTION_DATA_API_URL;
  if (mode !== 'live' && (env.VERCEL_ENV === 'production' || (env.NODE_ENV === 'production' && !(mode === 'sandbox' && isolatedPreview)))) throw new Error('Test payments forbidden in production');
  if (env.APP_ENV === 'sandbox' && (mode !== 'sandbox' || !isolatedPreview)) throw new Error('Sandbox requires an isolated preview');
  if (mode === 'fake' && env.ALLOW_LOCAL_FAKE_PROVIDERS !== 'true') throw new Error('Fake providers require explicit local flag');
  const origin = new URL(env.APP_URL || env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000');
  if (mode === 'live' && origin.protocol !== 'https:') throw new Error('Live payments require HTTPS');
  if (mode !== 'fake' && (!env.TOYYIBPAY_SECRET_KEY || !env.TOYYIBPAY_CATEGORY_CODE)) throw new Error('Payment configuration unavailable');
  return { mode: mode as PaymentConfig['mode'], baseUrl: mode === 'sandbox' ? 'https://dev.toyyibpay.com' : 'https://toyyibpay.com', secret: (env.TOYYIBPAY_SECRET_KEY || '').trim(), category: (env.TOYYIBPAY_CATEGORY_CODE || '').trim(), origin: origin.origin, duitnowQr: env.TOYYIBPAY_DUITNOW_QR === 'true' };
}
export function amountSen(value: unknown): number {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Invalid amount');
  const text = String(value);
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) throw new Error('Invalid amount');
  const [ringgit, sen = ''] = text.split('.');
  return Number(ringgit) * 100 + Number(sen.padEnd(2, '0'));
}
export function verifyCallback(fields: URLSearchParams, secret: string): boolean {
  const hash = fields.get('hash') || '';
  if (!secret || !/^[a-f0-9]{32}$/i.test(hash)) return false;
  for (const field of ['status', 'order_id', 'refno', 'hash', 'billcode', 'amount']) if (fields.getAll(field).length !== 1) return false;
  if (!['1','2','3'].includes(fields.get('status') || '')) return false;
  const expected = createHash('md5').update(secret + fields.get('status') + fields.get('order_id') + fields.get('refno') + 'ok').digest();
  return timingSafeEqual(expected, Buffer.from(hash, 'hex'));
}
async function call(config: PaymentConfig, action: string, fields: Record<string, string>): Promise<unknown> {
  const response = await fetch(`${config.baseUrl}/index.php/api/${action}`, { method: 'POST', body: new URLSearchParams(fields), signal: AbortSignal.timeout(15000), cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw new Error('Payment provider unavailable');
  const body = await response.text();
  try { return JSON.parse(body); } catch { return body; }
}
/** ToyyibPay said no, so there is certainly no bill and trying again is safe. The message is its reason. */
export class BillRefused extends Error {}
/** ToyyibPay answers 200 even when it refuses: a JSON error, or a code such as [KEY-DID-NOT-EXIST]. [FALSE] and anything else stays uncertain. */
function refusal(result: unknown): string | null {
  if (typeof result === 'string') return /^\s*\[(?!FALSE\])([A-Z-]{4,60})\]/.exec(result)?.[1] || null;
  const { status, msg } = (result || {}) as { status?: unknown; msg?: unknown };
  return status === 'error' && typeof msg === 'string' ? msg.slice(0, 200) : null;
}
/** Online banking (FPX) always, DuitNow QR once ToyyibPay has activated it on the account. Never cards. The workshop pays the fees. */
export async function createBill(config: PaymentConfig, order: { id: string; isFee?: boolean; item?: Item; amount_sen: number; owner_name: string; email: string; phone: string }) {
  if (config.mode === 'fake') return { billCode: `fake${crypto.randomUUID().replaceAll('-', '')}`, checkoutUrl: `${config.origin}/order/?order=${order.id}&payment=local_test` };
  const what = order.isFee ? 'JPJePlate recheck fee' : order.item && order.item !== 'set' ? `JPJePlate replacement ${ITEMS[order.item].name} and fitting` : 'JPJePlate order and installation';
  const bill = { userSecretKey: config.secret, categoryCode: config.category, billName: order.isFee ? 'ePlate recheck fee' : 'ePlate order', billDescription: what, billPriceSetting: '1', billPayorInfo: '1', billAmount: String(order.amount_sen), billReturnUrl: `${config.origin}/order/?order=${order.id}`, billCallbackUrl: `${config.origin}/api/webhooks/toyyibpay/`, billExternalReferenceNo: order.id, billTo: order.owner_name, billEmail: order.email, billPhone: order.phone, billPaymentChannel: '0', billChargeToCustomer: '' };
  let result = await call(config, 'createBill', config.duitnowQr ? { ...bill, enableDuitNowQR: '1', chargeDuitNowQR: '0' } : bill);
  // Online banking still works while ToyyibPay has DuitNow QR switched off.
  if (config.duitnowQr && /DuitNow QR is not activated/i.test(refusal(result) || '')) result = await call(config, 'createBill', bill);
  const reason = refusal(result);
  if (reason) throw new BillRefused(reason);
  const billCode: unknown = Array.isArray(result) ? result[0]?.BillCode : null;
  if (typeof billCode !== 'string' || !/^[a-zA-Z0-9]{4,64}$/.test(billCode)) throw new Error('Payment bill creation unconfirmed');
  return { billCode, checkoutUrl: `${config.baseUrl}/${billCode}` };
}
export type ConfirmedTransaction = { reference: string; amount_sen: number; order_id: string };
export function verifiedTransaction(value: unknown, orderId: string, expectedSen: number): ConfirmedTransaction | null {
  if (!Array.isArray(value)) throw new Error('Invalid provider transaction response');
  for (const item of value as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (String(row.billpaymentStatus) !== '1') continue;
    if (row.billExternalReferenceNo !== orderId || amountSen(row.billpaymentAmount) !== expectedSen) throw new Error('Provider payment mismatch');
    if (typeof row.billpaymentInvoiceNo !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(row.billpaymentInvoiceNo)) throw new Error('Invalid provider reference');
    return { reference: row.billpaymentInvoiceNo, amount_sen: expectedSen, order_id: orderId };
  }
  return null;
}
export async function reconcileBill(config: PaymentConfig, billCode: string, orderId: string, expectedSen: number) {
  if (config.mode === 'fake') return null; // Fake checkout never settles a real order.
  return verifiedTransaction(await call(config, 'getBillTransactions', { billCode }), orderId, expectedSen);
}
