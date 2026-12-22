import { requireOperations, isStaff, OperationError, operationFailure, orderFilters } from '@/lib/operations';
import { auditOnly, listOrders } from '@/lib/orders';
import { csvCell } from '@/lib/format';
const LIMIT = 1000;
export async function GET(request: Request) {
  try {
    const context = await requireOperations();
    if (!isStaff(context)) throw new OperationError('Access denied.', 403);
    const { orders, count } = await listOrders(context.db, context.actor, { ...orderFilters(new URL(request.url)), limit: LIMIT, offset: 0 });
    const rows = orders.map(order => [order.id, order.vehicle_registration, order.owner_name, order.email, order.owner_phone, order.status, order.created_at].map(csvCell).join(','));
    await context.db.batch([auditOnly(null, context.user.id, 'orders_csv_export', { rows: rows.length, truncated: count > LIMIT })]);
    return new Response('\ufeff' + ['Order ID,Plate,Owner,Email,Phone,Status,Created', ...rows].join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="eplate-orders-first-1000.csv"', 'Cache-Control': 'private, no-store' } });
  } catch (error) { return operationFailure(error); }
}
