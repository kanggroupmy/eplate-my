import { requireOperations, isStaff, OperationError, operationFailure, orderFilters } from '@/lib/operations';
import { auditOnly, listOrders } from '@/lib/orders';
import { itemTitle, statusLabel, TIME_ZONE, type CanonicalOrderStatus, type Item } from '@/lib/domain';
import { csvCell } from '@/lib/format';
const LIMIT = 1000;
/** Malaysia time, in a form Excel reads as a date. */
const time = (value: unknown) => value ? new Date(String(value)).toLocaleString('sv-SE', { timeZone: TIME_ZONE, dateStyle: 'short', timeStyle: 'short' }) : '';
export async function GET(request: Request) {
  try {
    const context = await requireOperations();
    if (!isStaff(context)) throw new OperationError('Access denied.', 403);
    const { orders, count } = await listOrders(context.db, context.actor, { ...orderFilters(new URL(request.url)), limit: LIMIT, offset: 0 });
    const rows = orders.map(order => [order.id, order.vehicle_registration, itemTitle(order.item as Item), order.owner_name, order.email, order.owner_phone, order.vehicle_brand, order.registration_date, statusLabel({ status: order.status as CanonicalOrderStatus, geran_due: order.geran_due }), Number(order.paid_sen || 0) / 100, time(order.fitting_at), time(order.created_at)].map(csvCell).join(','));
    await context.db.batch([auditOnly(null, context.user.id, 'orders_csv_export', { rows: rows.length, truncated: count > LIMIT })]);
    return new Response('\ufeff' + ['Order ID,Plate,Item,Owner,Email,Phone,Car,Registered,Status,Paid (RM),Fitting,Ordered', ...rows].join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="eplate-orders-first-1000.csv"', 'Cache-Control': 'private, no-store' } });
  } catch (error) { return operationFailure(error); }
}
