import { boundedBody } from '@/lib/security';
import { authorizeOrder, OperationError, operationFailure, requireOperations, requireUuid } from '@/lib/operations';
import { auditOnly, releasePayment, reservePayment, storeBill } from '@/lib/orders';
import { BillRefused, createBill, paymentConfig } from '@/lib/providers/toyyibpay';
import { sql } from '@/lib/db';
export const runtime = 'nodejs';
export const maxDuration = 60;
const checkout = (checkoutUrl: string) => Response.json({ checkoutUrl }, { headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  try {
    const context = await requireOperations(request);
    const { db, actor } = context;
    const body: unknown = JSON.parse(new TextDecoder().decode(await boundedBody(request, 8192)));
    const id = requireUuid(body && typeof body === 'object' && 'orderId' in body ? body.orderId : null);
    const order = await authorizeOrder(context, id);
    if (context.role !== 'customer' && context.role !== 'admin') throw new OperationError('Payment access unavailable.', 403);
    const config = paymentConfig();
    const [contacts] = await db.batch([sql('SELECT coalesce(guest_email,email) AS email,name FROM users WHERE id=?', order.user_id)]);
    const { created, payment } = await reservePayment(db, id, actor);
    if (payment.status === 'verified') throw new OperationError('This order is already paid.', 409);
    if (payment.bill_code) {
      if (payment.environment !== config.mode) throw new OperationError('Payment environment mismatch. Please contact support.', 409);
      return checkout(config.mode === 'fake' ? `${config.origin}/order/?order=${id}&payment=local_test` : `${config.baseUrl}/${payment.bill_code}`);
    }
    // An earlier attempt may have made a bill we never heard back about. Making another could charge the customer twice.
    if (!created) throw new OperationError('Payment setup is being checked. Please contact support before retrying.', 409);
    let bill: Awaited<ReturnType<typeof createBill>>;
    try { bill = await createBill(config, { id, isFee: payment.kind === 'recheck', item: order.item, amount_sen: Number(payment.amount_sen), owner_name: order.owner_name || String(contacts[0].name || 'eplate.my customer'), email: String(contacts[0].email), phone: order.owner_phone }); }
    catch (error) {
      if (error instanceof BillRefused) {
        await releasePayment(db, id, error.message);
        throw new OperationError('We could not start your payment, and no money was taken. Your order is saved. Please call us and we will fix it.', 503);
      }
      await db.batch([auditOnly(id, null, 'payment_bill_creation_uncertain')]);
      throw new OperationError('Payment setup requires a support check. Please do not retry payment yet.', 503);
    }
    try { await storeBill(db, id, null, bill.billCode, config.mode); }
    catch {
      await db.batch([auditOnly(id, null, 'payment_bill_storage_failed', { bill: bill.billCode })]);
      throw new OperationError('Payment setup requires a support check. Please do not pay yet.', 503);
    }
    return checkout(bill.checkoutUrl);
  } catch (error) { return operationFailure(error); }
}
