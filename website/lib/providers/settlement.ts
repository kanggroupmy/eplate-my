import { getDb } from '../dataApi';
import { sql } from '../db';
import { auditOnly, confirmPayment } from '../orders';
import { paymentConfig, reconcileBill, amountSen } from './toyyibpay';
/** Asks ToyyibPay whether a bill was paid, and records it. The callback alone is never trusted. */
export async function settlePayment(orderId: string, billCode?: string, callbackAmount?: string) {
  const db = getDb();
  if (!db) throw new Error('Database unavailable');
  const [payments] = await db.batch([sql("SELECT bill_code,environment,amount_sen FROM payments WHERE order_id=? AND bill_code IS NOT NULL AND (?='' OR bill_code=?) ORDER BY status='pending' DESC, created_at DESC LIMIT 1", orderId, billCode || '', billCode || '')]);
  const payment = payments[0];
  if (!payment) throw new Error('Unknown payment');
  const bill = String(payment.bill_code), expectedSen = Number(payment.amount_sen);
  const config = paymentConfig();
  if (payment.environment !== config.mode) throw new Error('Payment environment mismatch');
  if (callbackAmount !== undefined && amountSen(callbackAmount) !== expectedSen) throw new Error('Callback amount mismatch');
  let transaction: Awaited<ReturnType<typeof reconcileBill>>;
  try { transaction = await reconcileBill(config, bill, orderId, expectedSen); }
  catch {
    await db.batch([auditOnly(orderId, null, 'payment_reconciliation_failed', { bill })]);
    throw new Error('Payment reconciliation unavailable');
  }
  if (!transaction) return { confirmed: false };
  await confirmPayment(db, orderId, bill, transaction.reference, transaction.amount_sen);
  return { confirmed: true };
}
