import { canTransition, EDITABLE, PRICE_MYR, type AppRole, type CanonicalOrderStatus } from './domain.ts';
import { newId, nowIso, sql, type Db, type Row, type Statement } from './db.ts';

/*
 * Every rule about orders lives here. A change reads the order, checks the rules, then writes everything in one
 * transaction. The audit row carries the order's next number, so if something else changed the order in between,
 * the whole write is undone and the change starts again from fresh data.
 */
export class OrderError extends Error {}
export type Actor = { id: string | null; role: AppRole | 'provider' };
type Status = CanonicalOrderStatus;
export type Order = { id: string; user_id: string; status: Status; owner_name: string; vehicle_registration: string; vehicle_brand: string; registration_date: string; owner_phone: string; owner_id_number: string; price_sen: number; replacement_for: string | null; seq: number; created_at: string };
type Snapshot = { order: Order; payment: Row | null; appointment: Row | null };

const PRICE_SEN = PRICE_MYR * 100;
const NEEDS_PAYMENT: Status[] = ['admin_review', 'details_needed', 'submitted_to_jpjeplate', 'in_production', 'arrived_workshop', 'appointment_scheduled', 'installed'];
const isStaff = (actor: Actor) => actor.role === 'admin' || actor.role === 'operator';
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const forbid = (): never => { throw new OrderError('This action is not available for this order.'); };

class Change {
  statements: Statement[] = [];
  private audits: { action: string; details: Record<string, unknown> }[] = [];
  private at = nowIso();
  readonly snapshot: Snapshot;
  readonly actor: Actor;
  status: Status;
  constructor(snapshot: Snapshot, actor: Actor) { this.snapshot = snapshot; this.actor = actor; this.status = snapshot.order.status; }

  add(statement: string, ...params: (string | number | null)[]) { this.statements.push(sql(statement, ...params)); }
  audit(action: string, details: Record<string, unknown> = {}) { this.audits.push({ action, details }); }
  notify(event: string) { this.add('INSERT INTO notification_outbox(id,order_id,event,next_attempt_at,created_at) VALUES(?,?,?,?,?)', newId(), this.snapshot.order.id, event, this.at, this.at); }

  transition(to: Status, note = '', correction = false) {
    const from = this.status, { payment, appointment } = this.snapshot, role = this.actor.role;
    if (to === 'details_needed' && note.length < 3) throw new OrderError('Write what the customer needs to fix.');
    if (correction) {
      if (role !== 'admin' || note.length < 10) throw new OrderError('A correction needs an administrator and a reason of at least 10 characters.');
    } else if (role === 'provider' ? from !== 'payment_pending' || to !== 'admin_review' : !canTransition(from, to, role)) forbid();
    if (NEEDS_PAYMENT.includes(to) && payment?.status !== 'verified') throw new OrderError('This order has not been paid.');
    if (to === 'payment_pending' && payment?.status === 'verified') throw new OrderError('This order is already paid.');
    if (to === 'appointment_scheduled' && !appointment) throw new OrderError('Choose a fitting time first.');
    this.status = to;
    this.add('INSERT INTO order_status_events(id,order_id,status,previous_status,note,created_by,created_at) VALUES(?,?,?,?,?,?,?)', newId(), this.snapshot.order.id, to, from, note.slice(0, 2000) || null, this.actor.id, this.at);
    this.audit(correction ? 'status_correction' : 'status_transition', { from, to, reason: note || undefined });
    if (to === 'payment_pending') this.notify('order_received');
    if (to === 'details_needed') this.notify('details_needed');
    if (to === 'admin_review' && role === 'provider') { this.notify('payment_confirmed'); this.notify('staff_order_paid'); }
    if (to === 'admin_review' && role === 'customer') this.notify('staff_details_updated');
    if (to === 'submitted_to_jpjeplate') this.notify('submitted_for_production');
    if (to === 'arrived_workshop') this.notify('plate_arrived');
    if (to === 'appointment_scheduled') this.notify('appointment_confirmed');
    if (to === 'installed') this.notify('installation_completed');
  }

  finish(): Statement[] {
    const { order } = this.snapshot;
    if (!this.audits.length) return [];
    const audits = this.audits.map(({ action, details }, index) => sql('INSERT INTO audit_events(id,order_id,seq,actor_id,action,details,created_at) VALUES(?,?,?,?,?,?,?)', newId(), order.id, index ? null : order.seq + 1, this.actor.id, action, JSON.stringify(details), this.at));
    return [...audits, sql('UPDATE orders SET status=?,seq=?,updated_at=? WHERE id=?', this.status, order.seq + 1, this.at, order.id), ...this.statements];
  }
}

async function snapshot(db: Db, id: string): Promise<Snapshot> {
  const [orders, payments, appointments] = await db.batch([
    sql('SELECT * FROM orders WHERE id=?', id),
    sql('SELECT * FROM payments WHERE order_id=?', id),
    sql('SELECT * FROM appointments WHERE order_id=? AND active=1', id)
  ]);
  if (!orders[0]) throw new OrderError('Order unavailable.');
  return { order: orders[0] as Order, payment: payments[0] || null, appointment: appointments[0] || null };
}

async function change<T>(db: Db, id: string, actor: Actor, build: (change: Change) => T | Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const draft = new Change(await snapshot(db, id), actor);
    if (actor.role === 'customer' && draft.snapshot.order.user_id !== actor.id) forbid();
    const result = await build(draft);
    const statements = draft.finish();
    try { if (statements.length) await db.batch(statements); return result; }
    catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('SLOT_UNAVAILABLE')) throw new OrderError('That time has just been taken. Please choose another.');
      if (attempt >= 4 || !message.includes('audit_events.order_id, audit_events.seq')) throw error;
    }
  }
}

export const transition = (db: Db, id: string, actor: Actor, to: Status, note = '', correction = false) => change(db, id, actor, draft => {
  // Booking and fitting have their own steps, which check more.
  if (!correction && (to === 'appointment_scheduled' || to === 'installed')) forbid();
  draft.transition(to, note.trim(), correction);
});

export type Details = { plate: string; brand: string; registered: string; owner: string; phone: string; idNumber: string };
/** Checks the details the JPJePlate portal needs. A wrong one costs the workshop a failed check, so be strict. */
export function readDetails(input: Record<string, unknown>): Details {
  const details = { plate: text(input.vehicle_registration).toUpperCase().replace(/\s+/g, ' '), brand: text(input.vehicle_brand), registered: text(input.registration_date), owner: text(input.owner_name).replace(/\s+/g, ' '), phone: text(input.owner_phone), idNumber: text(input.owner_id_number).toUpperCase().replace(/[\s-]/g, '') };
  const registered = new Date(`${details.registered}T00:00:00+08:00`);
  if (!/^[A-Z0-9 ]{2,20}$/.test(details.plate)) throw new OrderError('Check the plate number.');
  if (!details.brand) throw new OrderError('Choose the car brand.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.registered) || !(registered.getTime() <= Date.now()) || registered.getFullYear() < 1990) throw new OrderError('Check the registration date. We can only order for cars already on the road.');
  if (details.owner.length < 2 || details.owner.length > 150) throw new OrderError('Enter the owner’s full name.');
  if (!/^60\d{8,10}$/.test(details.phone)) throw new OrderError('Enter a valid Malaysian mobile number.');
  // MyKad and new SSM numbers have 12 digits. Older SSM numbers are up to 7 digits and a letter.
  if (!/^(\d{12}|\d{5,7}[A-Z])$/.test(details.idNumber)) throw new OrderError('Check the IC or SSM number. An IC has 12 digits.');
  if (input.details_confirmed !== true) throw new OrderError('Confirm that your details match your grant and the car can use JPJePlate.');
  return details;
}

export async function saveDraft(db: Db, actor: Actor, id: string | null, input: Record<string, unknown>): Promise<{ id: string }> {
  if (!actor.id || actor.role === 'installer') forbid();
  const { plate, brand, registered, owner, phone, idNumber } = readDetails(input);
  if (id) return change(db, id, actor, draft => {
    if (!EDITABLE.includes(draft.status)) forbid();
    draft.add('UPDATE orders SET vehicle_registration=?,vehicle_brand=?,registration_date=?,owner_name=?,owner_phone=?,owner_id_number=? WHERE id=?', plate, brand, registered, owner, phone, idNumber, id);
    draft.audit('details_saved');
    return { id };
  });
  const same = () => db.batch([sql("SELECT id FROM orders WHERE user_id=? AND vehicle_registration=? AND status='draft' LIMIT 1", actor.id, plate)]).then(([rows]) => rows[0] as { id: string } | undefined);
  const existing = await same();
  if (existing) return saveDraft(db, actor, existing.id, input);
  const order = newId(), at = nowIso();
  try {
    await db.batch([
      sql("INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,price_sen,seq,created_at,updated_at) VALUES(?,?,'draft',?,?,?,?,?,?,?,1,?,?)", order, actor.id, plate, brand, registered, owner, phone, idNumber, PRICE_SEN, at, at),
      sql("INSERT INTO audit_events(id,order_id,seq,actor_id,action,created_at) VALUES(?,?,1,?,'details_saved',?)", newId(), order, actor.id, at)
    ]);
    return { id: order };
  } catch (error) {
    // Two quick taps on the button: keep the first order.
    const other = await same();
    if (other) return other;
    throw error;
  }
}

export const addNote = (db: Db, id: string, actor: Actor, note: string, visible: boolean) => change(db, id, actor, draft => {
  if (!isStaff(actor)) forbid();
  if (!note.trim() || note.trim().length > 2000) throw new OrderError('Write a note of up to 2,000 characters.');
  draft.add('INSERT INTO admin_notes(id,order_id,note,customer_visible,created_by,created_at) VALUES(?,?,?,?,?,?)', newId(), id, note.trim(), visible ? 1 : 0, actor.id, nowIso());
  draft.audit('note');
});

export const bookFitting = (db: Db, id: string, actor: Actor, slotId: string) => change(db, id, actor, async draft => {
  if (actor.role === 'installer' || !['arrived_workshop', 'appointment_scheduled'].includes(draft.status)) forbid();
  if (draft.snapshot.appointment?.slot_id === slotId) return;
  const [slots] = await db.batch([sql('SELECT starts_at FROM appointment_slots WHERE id=? AND active=1 AND starts_at>?', slotId, nowIso())]);
  if (!slots[0]) throw new OrderError('That time is no longer available. Please choose another.');
  const appointment = { id: newId(), slot_id: slotId, scheduled_at: slots[0].starts_at };
  draft.add('UPDATE appointments SET active=0 WHERE order_id=? AND active=1', id);
  draft.add('INSERT INTO appointments(id,order_id,slot_id,scheduled_at,created_by,created_at) VALUES(?,?,?,?,?,?)', appointment.id, id, slotId, appointment.scheduled_at, actor.id, nowIso());
  draft.snapshot.appointment = appointment;
  draft.audit('book', { slot_id: slotId });
  if (draft.status === 'arrived_workshop') draft.transition('appointment_scheduled'); else draft.notify('appointment_changed');
  if (actor.role === 'customer') draft.notify('staff_fitting_booked');
});

export const markFitted = (db: Db, id: string, actor: Actor, matched: boolean, note: string) => change(db, id, actor, draft => {
  if (actor.role === 'customer') forbid();
  if (!matched) throw new OrderError('Confirm that the customer and car match this order.');
  draft.transition('installed', note.trim());
});

const invoice = (draft: Change) => {
  const { order } = draft.snapshot;
  draft.add('INSERT INTO invoices(id,order_id,invoice_number,amount_sen,issued_by,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id) DO NOTHING', newId(), order.id, `EP-${order.id.replaceAll('-', '').toUpperCase()}`, order.price_sen, draft.actor.id, nowIso());
};
export const issueInvoice = (db: Db, id: string, actor: Actor) => change(db, id, actor, draft => { if (!isStaff(actor)) forbid(); invoice(draft); draft.audit('invoice'); });

export async function requestReplacement(db: Db, id: string, actor: Actor): Promise<{ id: string }> {
  return change(db, id, actor, async draft => {
    const { order } = draft.snapshot;
    if (actor.role === 'installer' || draft.status !== 'installed') forbid();
    const [open] = await db.batch([sql("SELECT id FROM orders WHERE replacement_for=? AND status NOT IN ('installed','cancelled') LIMIT 1", id)]);
    if (open[0]) return open[0] as { id: string };
    const replacement = newId(), at = nowIso();
    draft.add("INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,price_sen,replacement_for,seq,created_at,updated_at) VALUES(?,?,'draft',?,?,?,?,?,?,?,?,1,?,?)", replacement, order.user_id, order.vehicle_registration, order.vehicle_brand, order.registration_date, order.owner_name, order.owner_phone, order.owner_id_number, PRICE_SEN, id, at, at);
    draft.audit('replacement', { order_id: replacement });
    return { id: replacement };
  });
}

export async function addSlot(db: Db, actor: Actor, startsAt: string, capacity: number) {
  if (!isStaff(actor)) forbid();
  const starts = new Date(startsAt);
  if (!(starts.getTime() > Date.now())) throw new OrderError('Choose a time in the future.');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) throw new OrderError('Choose between 1 and 20 cars.');
  const id = newId();
  await db.batch([
    sql('INSERT INTO appointment_slots(id,starts_at,capacity) VALUES(?,?,?) ON CONFLICT(starts_at) DO UPDATE SET capacity=excluded.capacity,active=1', id, starts.toISOString(), capacity),
    auditOnly(null, actor.id, 'slot_opened', { starts_at: starts.toISOString(), capacity })
  ]);
}
export async function closeSlot(db: Db, actor: Actor, slotId: string) {
  if (!isStaff(actor)) forbid();
  await db.batch([sql('UPDATE appointment_slots SET active=0 WHERE id=?', slotId), auditOnly(null, actor.id, 'slot_closed', { slot_id: slotId })]);
}

/** Records something that does not change the order, such as opening an invoice. */
export const auditOnly = (orderId: string | null, actorId: string | null, action: string, details: Record<string, unknown> = {}) => sql('INSERT INTO audit_events(id,order_id,actor_id,action,details,created_at) VALUES(?,?,?,?,?,?)', newId(), orderId, actorId, action, JSON.stringify(details), nowIso());

/** Reserves the order's single payment before the provider is contacted. `created` is false when one already exists. */
export const reservePayment = (db: Db, id: string, actor: Actor) => change(db, id, actor, draft => {
  const { payment, order } = draft.snapshot;
  if (draft.status !== 'payment_pending') forbid();
  if (payment) return { created: false, payment };
  const reserved: Row = { id: newId(), order_id: id, amount_sen: order.price_sen, status: 'pending', environment: null, bill_code: null };
  draft.add('INSERT INTO payments(id,order_id,amount_sen,created_at) VALUES(?,?,?,?)', reserved.id, id, order.price_sen, nowIso());
  draft.audit('payment_reserved');
  return { created: true, payment: reserved };
});

export const storeBill = (db: Db, id: string, actorId: string | null, bill: string, environment: string) => change(db, id, { id: actorId, role: 'provider' }, draft => {
  const { payment } = draft.snapshot;
  if (!/^[A-Za-z0-9]{4,64}$/.test(bill) || !payment || payment.bill_code || payment.status !== 'pending') throw new OrderError('This payment already has a bill.');
  draft.add('UPDATE payments SET bill_code=?,environment=? WHERE id=?', bill, environment, payment.id);
  draft.audit('payment_bill_created', { bill });
});

export const confirmPayment = (db: Db, id: string, bill: string, reference: string, amountSen: number) => change(db, id, { id: null, role: 'provider' }, draft => {
  const { payment, order } = draft.snapshot;
  if (!payment || payment.bill_code !== bill || payment.amount_sen !== amountSen || order.price_sen !== amountSen || !reference || reference.length > 200) throw new OrderError('Payment does not match this order.');
  if (payment.status === 'verified') {
    if (payment.provider_reference !== reference) throw new OrderError('A second payment needs checking.');
    return { duplicate: true };
  }
  const at = nowIso();
  draft.add("UPDATE payments SET status='verified',provider_reference=?,verified_at=? WHERE id=?", reference, at, payment.id);
  draft.snapshot.payment = { ...payment, status: 'verified' };
  invoice(draft);
  draft.audit('payment_verified', { reference });
  // A payment that lands after a cancellation is recorded, but does not reopen the order.
  if (draft.status === 'payment_pending') draft.transition('admin_review');
  return { duplicate: false };
});

/* Reading */
const NOTHING = sql('SELECT 1 WHERE 0');
const openSlots = () => sql('SELECT id,starts_at FROM appointment_slots s WHERE active=1 AND starts_at>? AND capacity>(SELECT count(*) FROM appointments a WHERE a.slot_id=s.id AND a.active=1) ORDER BY starts_at LIMIT 100', nowIso());
const LIST = 'o.id,o.status,o.owner_name,o.owner_phone,o.vehicle_registration,o.vehicle_brand,o.price_sen,o.created_at,u.email';
const present = ({ price_sen, ...order }: Row) => ({ ...order, package_price: Number(price_sen) / 100 }) as Row & { package_price: number };
const ringgit = ({ amount_sen, ...row }: Row) => ({ ...row, amount: Number(amount_sen) / 100 }) as Row & { amount: number };

export async function listOrders(db: Db, actor: Actor, filter: { search: string; status: string; limit: number; offset: number }) {
  if (!isStaff(actor) && actor.role !== 'customer') forbid();
  const where: string[] = [], params: (string | number)[] = [];
  if (actor.role === 'customer') { where.push('o.user_id=?'); params.push(actor.id || ''); }
  if (filter.status) { where.push('o.status=?'); params.push(filter.status); }
  if (filter.search) {
    where.push("(o.id=? OR o.owner_name LIKE ? ESCAPE '\\' OR o.vehicle_registration LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR o.owner_phone LIKE ? ESCAPE '\\')");
    const like = `%${filter.search.replace(/[\\%_]/g, '\\$&')}%`;
    params.push(filter.search.toLowerCase(), like, like, like, like);
  }
  const from = `FROM orders o JOIN users u ON u.id=o.user_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
  const [rows, total, counts, slots] = await db.batch([
    sql(`SELECT ${LIST} ${from} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`, ...params, filter.limit, filter.offset),
    sql(`SELECT count(*) AS n ${from}`, ...params),
    isStaff(actor) ? sql('SELECT status,count(*) AS n FROM orders GROUP BY status') : NOTHING,
    isStaff(actor) ? openSlots() : NOTHING
  ]);
  return { orders: rows.map(present), count: Number(total[0].n), counts: Object.fromEntries(counts.map(row => [String(row.status), Number(row.n)])), ...(isStaff(actor) ? { slots } : {}) };
}

/** Installers must know the exact plate or full order number, and see only what they need to match the car. */
export async function findForInstaller(db: Db, search: string) {
  const plate = search.toUpperCase().replace(/\s/g, '');
  if (plate.length < 3) return [];
  const [rows] = await db.batch([sql("SELECT id,owner_name,vehicle_registration,status,created_at FROM orders WHERE status IN ('arrived_workshop','appointment_scheduled') AND (replace(vehicle_registration,' ','')=? OR id=?) LIMIT 10", plate, search.toLowerCase())]);
  return rows;
}

export async function getOrder(db: Db, id: string): Promise<Order | null> {
  const [rows] = await db.batch([sql('SELECT * FROM orders WHERE id=?', id)]);
  return rows[0] as Order | undefined || null;
}

const flag = (row: Row) => ({ ...row, active: row.active === 1 });
export async function orderForInstaller(db: Db, order: Order) {
  const [appointments] = await db.batch([sql('SELECT id,scheduled_at,active FROM appointments WHERE order_id=? AND active=1', order.id)]);
  return { order: { id: order.id, owner_name: order.owner_name, vehicle_registration: order.vehicle_registration, vehicle_brand: order.vehicle_brand, status: order.status, appointments: appointments.map(flag) } };
}

export async function orderDetail(db: Db, id: string, staff: boolean) {
  const [orders, payments, appointments, invoices, events, slots, notes, audit, notifications] = await db.batch([
    sql(`SELECT ${LIST},o.registration_date,o.owner_id_number FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?`, id),
    sql('SELECT id,amount_sen,status,created_at FROM payments WHERE order_id=?', id),
    sql('SELECT id,scheduled_at,active FROM appointments WHERE order_id=? ORDER BY created_at', id),
    sql('SELECT id,invoice_number,amount_sen,created_at FROM invoices WHERE order_id=?', id),
    sql('SELECT id,status,note,created_at FROM order_status_events WHERE order_id=? ORDER BY created_at, rowid', id),
    openSlots(),
    sql(`SELECT id,note,created_at FROM admin_notes WHERE order_id=? ${staff ? '' : 'AND customer_visible=1'} ORDER BY created_at`, id),
    staff ? sql('SELECT id,action,created_at FROM audit_events WHERE order_id=? ORDER BY created_at DESC LIMIT 100', id) : NOTHING,
    staff ? sql('SELECT id,event,status,attempts,last_error,created_at FROM notification_outbox WHERE order_id=? ORDER BY created_at DESC LIMIT 50', id) : NOTHING
  ]);
  if (!orders[0]) return null;
  return { order: { ...present(orders[0]), payments: payments.map(ringgit), appointments: appointments.map(flag), invoices: invoices.map(ringgit), order_status_events: events }, slots, notes, ...(staff ? { audit, notifications } : {}) };
}
