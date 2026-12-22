/** Canonical lifecycle. Monetary amounts sent to providers are integer sen. */
export const ORDER_STATUSES = ['draft','payment_pending','admin_review','details_needed','submitted_to_jpjeplate','in_production','arrived_workshop','appointment_scheduled','installed','cancelled'] as const;
export type CanonicalOrderStatus = typeof ORDER_STATUSES[number];
export type AppRole = 'customer' | 'operator' | 'admin' | 'installer';
export const PRICE_MYR = 168;
/** The official plate set, which installers may not mark up. The rest of the price is our service and fitting fee. */
export const PLATE_MYR = 98;
/** Our own fee, not a JPJ charge: covers the RM5 check and our time when a check fails because of the customer's details.
 * Customers agree to it before paying. Orders placed before a change agreed to the old amount. */
export const RECHECK_FEE_MYR = 10;
export const CURRENCY = 'MYR';
export const TIME_ZONE = 'Asia/Kuala_Lumpur';
export const STATUS_LABELS: Record<CanonicalOrderStatus,string> = {draft:'Not finished',payment_pending:'Waiting for payment',admin_review:'Paid, being checked',details_needed:'Details need fixing',submitted_to_jpjeplate:'Submitted to JPJePlate',in_production:'Plates being made',arrived_workshop:'Ready to book fitting',appointment_scheduled:'Fitting booked',installed:'Fitted',cancelled:'Cancelled'};
export const TRANSITIONS: Record<CanonicalOrderStatus, readonly CanonicalOrderStatus[]> = {draft:['payment_pending','cancelled'],payment_pending:['admin_review','cancelled'],admin_review:['submitted_to_jpjeplate','details_needed','cancelled'],details_needed:['admin_review','cancelled'],submitted_to_jpjeplate:['in_production','arrived_workshop','details_needed'],in_production:['arrived_workshop'],arrived_workshop:['appointment_scheduled'],appointment_scheduled:['installed'],installed:[],cancelled:[]};
/** Steps a customer or installer can take. Staff can take any step in TRANSITIONS. Only ToyyibPay can mark an order paid. */
const ALLOWED: Partial<Record<AppRole, Partial<Record<CanonicalOrderStatus, readonly CanonicalOrderStatus[]>>>> = {
  customer: { draft: ['payment_pending', 'cancelled'], payment_pending: ['cancelled'], details_needed: ['admin_review'], arrived_workshop: ['appointment_scheduled'] },
  installer: { appointment_scheduled: ['installed'] }
};
export function canTransition(from: CanonicalOrderStatus, to: CanonicalOrderStatus, role: AppRole): boolean {
  if (from === 'payment_pending' && to === 'admin_review') return false;
  return role === 'admin' || role === 'operator' ? TRANSITIONS[from].includes(to) : ALLOWED[role]?.[from]?.includes(to) ?? false;
}
/** Details can be changed until the order is being checked. */
export const EDITABLE: readonly CanonicalOrderStatus[] = ['draft', 'payment_pending', 'details_needed'];
export const formatMYR = (value:number) => new Intl.NumberFormat('en-MY',{style:'currency',currency:CURRENCY}).format(value);
