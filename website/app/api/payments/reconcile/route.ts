import { boundedBody } from '@/lib/security';
import { authorizeOrder, OperationError, operationFailure, requireOperations, requireUuid } from '@/lib/operations';
import { paymentConfig, reconcileBill } from '@/lib/providers/toyyibpay';
import { settlePayment } from '@/lib/providers/settlement';
import { reservePayment, storeBill } from '@/lib/orders';
import { dispatchSoon } from '@/lib/notifications';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const context = await requireOperations(request);
    if (!['admin', 'operator'].includes(context.role)) throw new OperationError('Staff access required.', 403);
    const body: unknown = JSON.parse(new TextDecoder().decode(await boundedBody(request, 8192)));
    const id = requireUuid(body && typeof body === 'object' && 'orderId' in body ? body.orderId : null);
    const order = await authorizeOrder(context, id);
    const billCode = body && typeof body === 'object' && 'billCode' in body ? body.billCode : undefined;
    if (billCode !== undefined && billCode !== '') {
      if (context.role !== 'admin' || typeof billCode !== 'string' || !/^[a-zA-Z0-9]{4,64}$/.test(billCode)) throw new OperationError('An administrator must provide a valid bill reference.', 403);
      const config = paymentConfig();
      const verified = await reconcileBill(config, billCode, id, order.status === 'details_needed' && order.recheck_fee_sen || order.price_sen);
      if (!verified) throw new OperationError('No matching successful payment found. Check the merchant record.', 409);
      await reservePayment(context.db, id, context.actor).catch(() => undefined);
      await storeBill(context.db, id, context.user.id, billCode, config.mode);
    }
    const settled = await settlePayment(id);
    dispatchSoon();
    return Response.json(settled);
  } catch (error) { return operationFailure(error); }
}
