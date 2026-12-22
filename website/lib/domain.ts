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
/** What an order can be for. Replacement prices include fitting. `noun` finishes "Your … are ready". */
export const ITEMS = {
  set: { name: 'JPJePlate set', price: PRICE_MYR, noun: 'plates' },
  rear: { name: 'rear plate', price: 88, noun: 'plate' },
  front: { name: 'front plate', price: 128, noun: 'plate' },
  both: { name: 'front and rear plates', price: 178, noun: 'plates' },
  rfid: { name: 'RFID sticker', price: 78, noun: 'sticker' },
  rfid_rear: { name: 'RFID sticker and rear plate', price: 128, noun: 'plate and sticker' },
  rfid_front: { name: 'RFID sticker and front plate', price: 168, noun: 'plate and sticker' }
} as const;
export type Item = keyof typeof ITEMS;
export const isItem = (value: unknown): value is Item => typeof value === 'string' && Object.hasOwn(ITEMS, value);
export const itemTitle = (item: Item) => `${item === 'set' ? 'New' : 'Replacement'} ${ITEMS[item].name}`;
/** One plate or sticker "is", everything else "are". */
export const itemWords = (item: Item) => {
  const { noun } = ITEMS[item], one = noun === 'plate' || noun === 'sticker';
  return { noun, are: one ? 'is' : 'are', have: one ? 'has' : 'have', they: one ? 'it' : 'they', them: one ? 'it' : 'them', reach: one ? 'reaches' : 'reach' };
};
export const CURRENCY = 'MYR';
export const TIME_ZONE = 'Asia/Kuala_Lumpur';
export const STATUS_LABELS: Record<CanonicalOrderStatus,string> = {draft:'Not finished',payment_pending:'Waiting for payment',admin_review:'Paid, being checked',details_needed:'Details needed',submitted_to_jpjeplate:'Submitted to JPJePlate',in_production:'Plates being made',arrived_workshop:'Ready to book fitting',appointment_scheduled:'Fitting booked',installed:'Fitted',cancelled:'Cancelled'};
/** Says so when a paid customer still owes us their geran. */
export const statusLabel = (order: { status: CanonicalOrderStatus; geran_due?: unknown }) => order.geran_due ? 'Paid, VOC (Geran) needed' : STATUS_LABELS[order.status];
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
