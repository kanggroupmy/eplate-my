import { canTransition, EDITABLE, isItem, ITEMS, RECHECK_FEE_MYR, type AppRole, type Item, type CanonicalOrderStatus } from './domain.ts';
import { checkIdNumber, checkPlate } from './details.ts';
import { malaysiaDate, morningIn, openUsualTimes } from './fitting.ts';
import { newId, nowIso, sql, type Db, type Row, type Statement } from './db.ts';

/*
 * Every rule about orders lives here. A change reads the order, checks the rules, then writes everything in one
 * transaction. The audit row carries the order's next number, so if something else changed the order in between,
 * the whole write is undone and the change starts again from fresh data.
 */
export class OrderError extends Error {}
/** `email` is set only when they proved it is theirs, with an emailed link. */
/** `link` is the one order an emailed upload link was made for. */
export type Actor = { id: string | null; role: AppRole | 'provider'; email?: string; link?: string };
type Status = CanonicalOrderStatus;
export type Order = { id: string; user_id: string; guest_email: string | null; status: Status; item: Item; owner_name: string; vehicle_registration: string; vehicle_brand: string; registration_date: string; owner_phone: string; owner_id_number: string; price_sen: number; replacement_for: string | null; geran_key: string | null; geran_type: string | null; recheck_fee_sen: number | null; seq: number; created_at: string };
/** `payment` is for the order itself. `recheck` is a recheck fee that has been started but not paid. */
type Snapshot = { order: Order; payment: Row | null; recheck: Row | null; payments: Row[]; appointment: Row | null };

const NEEDS_PAYMENT: Status[] = ['admin_review', 'details_needed', 'submitted_to_jpjeplate', 'in_production', 'arrived_workshop', 'appointment_scheduled', 'installed'];
const isStaff = (actor: Actor) => actor.role === 'admin' || actor.role === 'operator';
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
/** Their own order, or one placed by a guest who typed the address they have proved is theirs. */
export const owns = (actor: Actor, order: Order) => order.user_id === actor.id || actor.link === order.id || Boolean(actor.email && order.guest_email === actor.email);
/** The guest may have mistyped the address, so whoever has it can follow the order but not see the IC number, phone number or geran. */
export const hidesPapers = (actor: Actor, order: Order) => actor.role === 'customer' && order.user_id !== actor.id;
/** Customers may pay first and send their geran, and the details copied from it, afterwards. */
const lacksPapers = (order: Order) => !order.geran_key || !order.vehicle_brand || !order.registration_date || !order.owner_name || !order.owner_id_number;
/** Paid, but we cannot check or order anything yet. LIST has the same rule for the pages, as `geran_due`. */
export const awaitsPapers = (order: Order) => order.status === 'details_needed' && lacksPapers(order);
/** Days after paying. Staff call after the last one. The owner agreed to cancel and refund after 30 days. */
const REMINDER_DAYS = [1, 3, 7];
const ONE = 'SELECT o.*,u.guest_email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?';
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
  notify(event: string, sendAt = this.at) { this.add('INSERT INTO notification_outbox(id,order_id,event,next_attempt_at,created_at) VALUES(?,?,?,?,?)', newId(), this.snapshot.order.id, event, sendAt, this.at); }

  transition(to: Status, note = '', correction = false) {
    const from = this.status, { payment, appointment } = this.snapshot, role = this.actor.role;
    if (to === 'details_needed' && role !== 'provider' && note.length < 3) throw new OrderError('Write what the customer needs to fix.');
    if (correction) {
      if (role !== 'admin' || note.length < 10) throw new OrderError('A correction needs an administrator and a reason of at least 10 characters.');
    } else if (role === 'provider' ? !(from === 'payment_pending' && to === 'details_needed') && (!['payment_pending', 'details_needed'].includes(from) || to !== 'admin_review') : !canTransition(from, to, role)) forbid();
    if (!correction && role !== 'provider' && (to === 'admin_review' || to === 'submitted_to_jpjeplate') && lacksPapers(this.snapshot.order)) throw new OrderError('The VOC (Geran) and the details on it are still missing.');
    if (NEEDS_PAYMENT.includes(to) && payment?.status !== 'verified') throw new OrderError('This order has not been paid.');
    if (to === 'payment_pending' && payment?.status === 'verified') throw new OrderError('This order is already paid.');
    if (to === 'appointment_scheduled' && !appointment) throw new OrderError('Choose a fitting time first.');
    if (role === 'customer' && to === 'admin_review' && this.snapshot.order.recheck_fee_sen) throw new OrderError('Pay the recheck fee to send your corrected details.');
    this.status = to;
    // Paid, or waived by staff who moved the order on.
    if (from === 'details_needed') {
      this.add('UPDATE orders SET recheck_fee_sen=NULL WHERE id=?', this.snapshot.order.id);
      this.add("DELETE FROM notification_outbox WHERE order_id=? AND event='geran_reminder' AND status='pending'", this.snapshot.order.id);
    }
    this.add('INSERT INTO order_status_events(id,order_id,status,previous_status,note,created_by,created_at) VALUES(?,?,?,?,?,?,?)', newId(), this.snapshot.order.id, to, from, note.slice(0, 2000) || null, this.actor.id, this.at);
    this.audit(correction ? 'status_correction' : 'status_transition', { from, to, reason: note || undefined });
    if (to === 'payment_pending') this.notify('order_received');
    if (to === 'details_needed' && role === 'provider') {
      this.notify('geran_needed'); this.notify('staff_paid_no_geran');
      for (const days of REMINDER_DAYS) this.notify('geran_reminder', morningIn(days));
    } else if (to === 'details_needed') this.notify('details_needed');
    if (to === 'admin_review' && role === 'provider') { this.notify('payment_confirmed'); this.notify(from === 'details_needed' ? 'staff_details_updated' : 'staff_order_paid'); }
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
    sql(ONE, id),
    sql('SELECT * FROM payments WHERE order_id=?', id),
    sql('SELECT * FROM appointments WHERE order_id=? AND active=1', id)
  ]);
  if (!orders[0]) throw new OrderError('Order unavailable.');
  return { order: orders[0] as Order, payments, payment: payments.find(row => row.kind === 'order') || null, recheck: payments.find(row => row.kind === 'recheck' && row.status === 'pending') || null, appointment: appointments[0] || null };
}

async function change<T>(db: Db, id: string, actor: Actor, build: (change: Change) => T | Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const draft = new Change(await snapshot(db, id), actor);
    if (actor.role === 'customer' && !owns(actor, draft.snapshot.order)) forbid();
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

export const transition = (db: Db, id: string, actor: Actor, to: Status, note = '', { correction = false, geranMatches = false, recheckFee = false } = {}) => change(db, id, actor, async draft => {
  // Booking and fitting have their own steps, which check more.
  if (!correction && (to === 'appointment_scheduled' || to === 'installed')) forbid();
  // Each check on the JPJePlate portal costs RM5, so staff compare the typed details with the geran first.
  if (!correction && to === 'submitted_to_jpjeplate') {
    if (!geranMatches) throw new OrderError('Check every detail against the VOC (Geran) first.');
    draft.audit('geran_matched');
  }
  if (to === 'payment_pending' && actor.role === 'customer') {
    const { order } = draft.snapshot;
    const [open] = await db.batch([sql("SELECT 1 AS found FROM orders WHERE user_id=? AND id<>? AND replace(vehicle_registration,' ','')=? AND status NOT IN ('draft','installed','cancelled') LIMIT 1", order.user_id, id, order.vehicle_registration.replaceAll(' ', ''))]);
    if (open[0]) throw new OrderError('You already have an open order for this plate. Open it under “Your orders”.');
  }
  draft.transition(to, note.trim(), correction);
  if (recheckFee && to === 'details_needed' && !correction) {
    draft.add('UPDATE orders SET recheck_fee_sen=? WHERE id=?', RECHECK_FEE_MYR * 100, id);
    draft.audit('recheck_fee_charged');
  }
});

export type Details = { plate: string; brand: string; registered: string; owner: string; phone: string; idNumber: string };
/** Checks the details the JPJePlate portal needs. A wrong one costs the workshop a failed check, so be strict. */
/** `later` checks only what we need before the geran comes. `paid` skips the rules they agreed to when they paid. */
export function readDetails(input: Record<string, unknown>, stage: 'full' | 'later' | 'paid' = 'full'): Details {
  const details = { plate: text(input.vehicle_registration).toUpperCase().replace(/\s+/g, ' '), brand: text(input.vehicle_brand), registered: text(input.registration_date), owner: text(input.owner_name).replace(/\s+/g, ' '), phone: text(input.owner_phone), idNumber: text(input.owner_id_number).toUpperCase().replace(/[\s-]/g, '') };
  const registered = new Date(`${details.registered}T00:00:00+08:00`);
  const plateProblem = checkPlate(details.plate), idProblem = checkIdNumber(details.idNumber);
  if (plateProblem) throw new OrderError(plateProblem);
  if (!/^60\d{8,10}$/.test(details.phone)) throw new OrderError('Enter a valid Malaysian mobile number.');
  if (stage !== 'paid') {
    if (input.fee_agreed !== true) throw new OrderError('Agree to the recheck fee first.');
    if (input.no_change_of_mind !== true) throw new OrderError('Agree to the cancellation rule first.');
  }
  if (stage === 'later') {
    if (input.details_confirmed !== true) throw new OrderError('Confirm your plate number and that the car can use JPJePlate.');
    return { ...details, brand: '', registered: '', owner: '', idNumber: '' };
  }
  if (!details.brand) throw new OrderError('Choose the car brand.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.registered) || !(registered.getTime() <= Date.now()) || registered.getFullYear() < 1990) throw new OrderError('Check the registration date. We can only order for cars already on the road.');
  if (details.owner.length < 2 || details.owner.length > 150) throw new OrderError('Enter the owner’s full name.');
  if (idProblem) throw new OrderError(idProblem);
  if (input.details_confirmed !== true) throw new OrderError('Confirm that your details match your VOC (Geran) and the car can use JPJePlate.');
  return details;
}

function readItem(value: unknown): Item {
  if (!isItem(value)) throw new OrderError('Choose what you need.');
  return value;
}
const priceSen = (item: Item) => ITEMS[item].price * 100;

/** Kept with every save before paying, as proof of what the customer agreed to. */
const AGREED = { agreed_recheck_fee_sen: RECHECK_FEE_MYR * 100, agreed_no_change_of_mind: true };
function writeDetails(draft: Change, input: Record<string, unknown>, later = false) {
  const { order } = draft.snapshot;
  // Someone who cannot see the phone number may leave it as it is.
  const next = readDetails({ ...input, owner_phone: input.owner_phone || order.owner_phone }, later ? 'later' : draft.status === 'details_needed' ? 'paid' : 'full');
  if (later) return draft.add('UPDATE orders SET vehicle_registration=?,owner_phone=? WHERE id=?', next.plate, next.phone, order.id);
  Object.assign(order, { vehicle_registration: next.plate, vehicle_brand: next.brand, registration_date: next.registered, owner_name: next.owner, owner_phone: next.phone, owner_id_number: next.idNumber });
  draft.add('UPDATE orders SET vehicle_registration=?,vehicle_brand=?,registration_date=?,owner_name=?,owner_phone=?,owner_id_number=? WHERE id=?', next.plate, next.brand, next.registered, next.owner, next.phone, next.idNumber, order.id);
}
export async function saveDraft(db: Db, actor: Actor, id: string | null, input: Record<string, unknown>): Promise<{ id: string }> {
  if (!actor.id || actor.role === 'installer') forbid();
  const later = input.geran_later === true, agreed = { ...AGREED, ...(later ? { geran_later: true } : {}) };
  if (id) return change(db, id, actor, draft => {
    if (!EDITABLE.includes(draft.status) || (later && draft.status === 'details_needed')) forbid();
    writeDetails(draft, input, later);
    // Once they have gone to pay, the bill is made and what they are buying is fixed.
    if (draft.status === 'draft') {
      const item = readItem(input.item ?? draft.snapshot.order.item);
      draft.add('UPDATE orders SET item=?,price_sen=? WHERE id=?', item, priceSen(item), id);
    }
    draft.audit('details_saved', draft.status === 'details_needed' ? {} : agreed);
    return { id };
  });
  const { plate, brand, registered, owner, phone, idNumber } = readDetails(input, later ? 'later' : 'full');
  const item = readItem(input.item ?? 'set');
  const same = () => db.batch([sql("SELECT id FROM orders WHERE user_id=? AND vehicle_registration=? AND status='draft' LIMIT 1", actor.id, plate)]).then(([rows]) => rows[0] as { id: string } | undefined);
  const existing = await same();
  if (existing) return saveDraft(db, actor, existing.id, input);
  const order = newId(), at = nowIso();
  try {
    await db.batch([
      sql("INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,item,price_sen,seq,created_at,updated_at) VALUES(?,?,'draft',?,?,?,?,?,?,?,?,1,?,?)", order, actor.id, plate, brand, registered, owner, phone, idNumber, item, priceSen(item), at, at),
      sql("INSERT INTO audit_events(id,order_id,seq,actor_id,action,details,created_at) VALUES(?,?,1,?,'details_saved',?,?)", newId(), order, actor.id, JSON.stringify(agreed), at)
    ]);
    return { id: order };
  } catch (error) {
    // Two quick taps on the button: keep the first order.
    const other = await same();
    if (other) return other;
    throw error;
  }
}

/** Points the order at a newly stored geran. The Worker deletes the file it replaces. */
export const setGeran = (db: Db, id: string, actor: Actor, key: string, type: string) => change(db, id, actor, draft => {
  if (actor.role === 'installer' || !EDITABLE.includes(draft.status)) forbid();
  writeGeran(draft, key, type);
});
function writeGeran(draft: Change, key: string, type: string) {
  Object.assign(draft.snapshot.order, { geran_key: key, geran_type: type });
  draft.add('UPDATE orders SET geran_key=?,geran_type=?,geran_deleted_at=NULL WHERE id=?', key, type, draft.snapshot.order.id);
  draft.audit('geran_uploaded');
}
/** Everything at once from an emailed upload link, which can do nothing else. */
export const sendPapers = (db: Db, id: string, input: Record<string, unknown>, key: string, type: string) => change(db, id, { id: null, role: 'customer', link: id }, draft => {
  if (!awaitsPapers(draft.snapshot.order)) throw new OrderError('We already have your VOC (Geran).');
  writeDetails(draft, input);
  writeGeran(draft, key, type);
  draft.transition('admin_review');
});
/** Sends the upload link again: staff press a button, or a guest corrects their email. */
export const remindGeran = (db: Db, id: string, actor: Actor) => change(db, id, actor, draft => {
  if (!awaitsPapers(draft.snapshot.order)) forbid();
  draft.notify('geran_needed');
  draft.audit('geran_link_sent');
});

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

export async function requestReplacement(db: Db, id: string, actor: Actor, wanted: unknown): Promise<{ id: string }> {
  const item = readItem(wanted);
  return change(db, id, actor, async draft => {
    const { order } = draft.snapshot;
    if (actor.role === 'installer' || draft.status !== 'installed') forbid();
    const [open] = await db.batch([sql("SELECT id,status FROM orders WHERE replacement_for=? AND status NOT IN ('installed','cancelled') LIMIT 1", id)]);
    if (open[0]) {
      if (open[0].status === 'draft') {
        draft.add("UPDATE orders SET item=?,price_sen=? WHERE id=? AND status='draft'", item, priceSen(item), String(open[0].id));
        draft.audit('replacement', { order_id: open[0].id, item });
      }
      return { id: String(open[0].id) };
    }
    const replacement = newId(), at = nowIso();
    draft.add("INSERT INTO orders(id,user_id,status,vehicle_registration,vehicle_brand,registration_date,owner_name,owner_phone,owner_id_number,item,price_sen,replacement_for,seq,created_at,updated_at) VALUES(?,?,'draft',?,?,?,?,?,?,?,?,?,1,?,?)", replacement, actor.role === 'customer' ? actor.id : order.user_id, order.vehicle_registration, order.vehicle_brand, order.registration_date, order.owner_name, order.owner_phone, hidesPapers(actor, order) ? '' : order.owner_id_number, item, priceSen(item), id, at, at);
    draft.audit('replacement', { order_id: replacement, item });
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

/** Closes every time on one Malaysian date, for a holiday. Fittings already booked that day stay booked. */
export async function closeDay(db: Db, actor: Actor, date: string) {
  if (!isStaff(actor)) forbid();
  const start = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00+08:00`) : NaN;
  if (Number.isNaN(start)) throw new OrderError('Choose a day.');
  await db.batch([sql('UPDATE appointment_slots SET active=0 WHERE starts_at>=? AND starts_at<?', new Date(start).toISOString(), new Date(start + 86400000).toISOString()), auditOnly(null, actor.id, 'day_closed', { date })]);
}

/** Records something that does not change the order, such as opening an invoice. */
export const auditOnly = (orderId: string | null, actorId: string | null, action: string, details: Record<string, unknown> = {}) => sql('INSERT INTO audit_events(id,order_id,actor_id,action,details,created_at) VALUES(?,?,?,?,?,?)', newId(), orderId, actorId, action, JSON.stringify(details), nowIso());

/** Reserves the payment that is due, for the order or a recheck fee, before the provider is contacted. `created` is false when one already exists. */
export const reservePayment = (db: Db, id: string, actor: Actor) => change(db, id, actor, draft => {
  const { order } = draft.snapshot, fee = draft.status === 'details_needed' ? order.recheck_fee_sen : null;
  if (draft.status !== 'payment_pending' && !fee) forbid();
  const existing = fee ? draft.snapshot.recheck : draft.snapshot.payment;
  if (existing) return { created: false, payment: existing };
  const reserved: Row = { id: newId(), order_id: id, kind: fee ? 'recheck' : 'order', amount_sen: fee || order.price_sen, status: 'pending', environment: null, bill_code: null };
  draft.add('INSERT INTO payments(id,order_id,kind,amount_sen,created_at) VALUES(?,?,?,?,?)', reserved.id, id, reserved.kind, reserved.amount_sen, nowIso());
  draft.audit('payment_reserved');
  return { created: true, payment: reserved };
});

/** Lets the customer try again after the provider clearly refused to make a bill. */
export const releasePayment = (db: Db, id: string, reason: string) => change(db, id, { id: null, role: 'provider' }, draft => {
  const payment = draft.snapshot.recheck || draft.snapshot.payment;
  if (!payment || payment.bill_code || payment.status !== 'pending') throw new OrderError('This payment already has a bill.');
  draft.add('DELETE FROM payments WHERE id=?', payment.id);
  draft.audit('payment_bill_refused', { reason });
});

export const storeBill = (db: Db, id: string, actorId: string | null, bill: string, environment: string) => change(db, id, { id: actorId, role: 'provider' }, draft => {
  const payment = draft.snapshot.recheck || draft.snapshot.payment;
  if (!/^[A-Za-z0-9]{4,64}$/.test(bill) || !payment || payment.bill_code || payment.status !== 'pending') throw new OrderError('This payment already has a bill.');
  draft.add('UPDATE payments SET bill_code=?,environment=? WHERE id=?', bill, environment, payment.id);
  draft.audit('payment_bill_created', { bill });
});

export const confirmPayment = (db: Db, id: string, bill: string, reference: string, amountSen: number) => change(db, id, { id: null, role: 'provider' }, draft => {
  const payment = draft.snapshot.payments.find(row => row.bill_code === bill), isFee = payment?.kind === 'recheck';
  if (!payment || payment.amount_sen !== amountSen || (!isFee && draft.snapshot.order.price_sen !== amountSen) || !reference || reference.length > 200) throw new OrderError('Payment does not match this order.');
  if (payment.status === 'verified') {
    if (payment.provider_reference !== reference) throw new OrderError('A second payment needs checking.');
    return { duplicate: true };
  }
  const at = nowIso();
  draft.add("UPDATE payments SET status='verified',provider_reference=?,verified_at=? WHERE id=?", reference, at, payment.id);
  if (!isFee) { draft.snapshot.payment = { ...payment, status: 'verified' }; invoice(draft); }
  draft.audit('payment_verified', { reference });
  // A payment that lands after a cancellation is recorded, but does not reopen the order.
  if (draft.status === (isFee ? 'details_needed' : 'payment_pending')) draft.transition(!isFee && lacksPapers(draft.snapshot.order) ? 'details_needed' : 'admin_review');
  return { duplicate: false };
});

/* Reading */
const NOTHING = sql('SELECT 1 WHERE 0');
const openSlots = () => sql('SELECT id,starts_at FROM appointment_slots s WHERE active=1 AND starts_at>? AND capacity>(SELECT count(*) FROM appointments a WHERE a.slot_id=s.id AND a.active=1) ORDER BY starts_at LIMIT 500', nowIso());
const LIST = "o.id,o.status,o.item,o.owner_name,o.owner_phone,o.vehicle_registration,o.vehicle_brand,o.price_sen,o.created_at,coalesce(u.guest_email,u.email) AS email,u.guest_email IS NULL AS email_checked,u.name AS customer_name,o.registration_date,(SELECT scheduled_at FROM appointments a WHERE a.order_id=o.id AND a.active=1) AS fitting_at,(SELECT sum(amount_sen) FROM payments p WHERE p.order_id=o.id AND p.status='verified') AS paid_sen,(SELECT min(verified_at) FROM payments p WHERE p.order_id=o.id AND p.status='verified') AS paid_at,o.status='details_needed' AND (o.geran_key IS NULL OR '' IN (o.vehicle_brand,o.registration_date,o.owner_name,o.owner_id_number)) AS geran_due";
const present = ({ price_sen, ...order }: Row) => ({ ...order, package_price: Number(price_sen) / 100 }) as Row & { package_price: number };
const ringgit = ({ amount_sen, ...row }: Row) => ({ ...row, amount: Number(amount_sen) / 100 }) as Row & { amount: number };

export async function listOrders(db: Db, actor: Actor, filter: { search: string; status: string; limit: number; offset: number }) {
  if (!isStaff(actor) && actor.role !== 'customer') forbid();
  const where: string[] = [], params: (string | number)[] = [];
  if (actor.role === 'customer') { where.push('(o.user_id=? OR u.guest_email=?)'); params.push(actor.id || '', actor.email || ''); }
  if (filter.status) { where.push('o.status=?'); params.push(filter.status); }
  if (filter.search) {
    where.push("(o.id LIKE ? ESCAPE '\\' OR o.owner_name LIKE ? ESCAPE '\\' OR replace(o.vehicle_registration,' ','') LIKE ? ESCAPE '\\' OR coalesce(u.guest_email,u.email) LIKE ? ESCAPE '\\' OR o.owner_phone LIKE ? ESCAPE '\\')");
    const exact = filter.search.replace(/[\\%_]/g, '\\$&'), digits = filter.search.replace(/\D/g, '').replace(/^0/, '');
    // Pages show the first 8 characters of an order number. Phones are stored as 60123456789 but typed as 012-345 6789.
    params.push(filter.search.length >= 8 ? `${exact.toLowerCase()}%` : '', `%${exact}%`, `%${exact.replace(/ /g, '')}%`, `%${exact}%`, digits.length >= 4 ? `%${digits}%` : '');
  }
  const from = `FROM orders o JOIN users u ON u.id=o.user_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
  const staff = isStaff(actor), today = new Date(`${malaysiaDate(Date.now())}T00:00:00+08:00`), month = new Date(`${malaysiaDate(Date.now()).slice(0, 7)}-01T00:00:00+08:00`);
  const [, rows, total, counts, slots, open, fittings, sales] = await db.batch([
    staff ? openUsualTimes() : NOTHING,
    sql(`SELECT ${LIST} ${from} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`, ...params, filter.limit, filter.offset),
    sql(`SELECT count(*) AS n ${from}`, ...params),
    staff ? sql('SELECT status,count(*) AS n FROM orders GROUP BY status') : NOTHING,
    staff ? openSlots() : NOTHING,
    // Everything someone still has to act on, longest waiting first.
    staff ? sql(`SELECT ${LIST},o.updated_at FROM orders o JOIN users u ON u.id=o.user_id WHERE o.status IN ('admin_review','details_needed','submitted_to_jpjeplate','in_production','arrived_workshop') ORDER BY o.updated_at LIMIT 300`) : NOTHING,
    // Fittings from today on, and earlier ones nobody has marked as fitted.
    staff ? sql(`SELECT ${LIST} FROM orders o JOIN users u ON u.id=o.user_id JOIN appointments f ON f.order_id=o.id AND f.active=1 WHERE o.status='appointment_scheduled' OR (o.status='installed' AND f.scheduled_at>=?) ORDER BY f.scheduled_at LIMIT 300`, today.toISOString()) : NOTHING,
    staff ? sql("SELECT count(CASE WHEN kind='order' THEN 1 END) AS orders,coalesce(sum(amount_sen),0) AS sen FROM payments WHERE status='verified' AND verified_at>=?", month.toISOString()) : NOTHING
  ]);
  return {
    orders: rows.map(present).map((order): ReturnType<typeof present> => staff ? order : { ...order, owner_phone: '' }), count: Number(total[0].n), counts: Object.fromEntries(counts.map(row => [String(row.status), Number(row.n)])),
    ...(staff ? { slots, open: open.map(present), fittings: fittings.map(present), month: { orders: Number(sales[0].orders), amount: Number(sales[0].sen) / 100 } } : {})
  };
}

/** Installers must know the exact plate or full order number, and see only what they need to match the car. */
export async function findForInstaller(db: Db, search: string) {
  const plate = search.toUpperCase().replace(/\s/g, '');
  if (plate.length < 3) return [];
  const [rows] = await db.batch([sql("SELECT id,item,owner_name,vehicle_registration,status,created_at FROM orders WHERE status IN ('arrived_workshop','appointment_scheduled') AND (replace(vehicle_registration,' ','')=? OR id=?) LIMIT 10", plate, search.toLowerCase())]);
  return rows;
}

export async function getOrder(db: Db, id: string): Promise<Order | null> {
  const [rows] = await db.batch([sql(ONE, id)]);
  return rows[0] as Order | undefined || null;
}

const flag = (row: Row) => ({ ...row, active: row.active === 1 });
export async function orderForInstaller(db: Db, order: Order) {
  const [appointments] = await db.batch([sql('SELECT id,scheduled_at,active FROM appointments WHERE order_id=? AND active=1', order.id)]);
  return { order: { id: order.id, item: order.item, owner_name: order.owner_name, vehicle_registration: order.vehicle_registration, vehicle_brand: order.vehicle_brand, status: order.status, appointments: appointments.map(flag) } };
}

export async function orderDetail(db: Db, id: string, staff: boolean, hidden = false) {
  const [, orders, payments, appointments, invoices, events, slots, notes, audit, notifications] = await db.batch([
    openUsualTimes(),
    sql(`SELECT ${LIST},o.owner_id_number,o.geran_type,o.geran_deleted_at,o.recheck_fee_sen FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?`, id),
    sql('SELECT id,kind,amount_sen,status,created_at FROM payments WHERE order_id=? ORDER BY created_at', id),
    sql('SELECT id,scheduled_at,active FROM appointments WHERE order_id=? ORDER BY created_at', id),
    sql('SELECT id,invoice_number,amount_sen,created_at FROM invoices WHERE order_id=?', id),
    sql('SELECT id,status,note,created_at FROM order_status_events WHERE order_id=? ORDER BY created_at, rowid', id),
    openSlots(),
    sql(`SELECT id,note,created_at FROM admin_notes WHERE order_id=? ${staff ? '' : 'AND customer_visible=1'} ORDER BY created_at`, id),
    staff ? sql('SELECT id,action,created_at FROM audit_events WHERE order_id=? ORDER BY created_at DESC LIMIT 100', id) : NOTHING,
    staff ? sql('SELECT id,event,status,attempts,last_error,next_attempt_at,created_at FROM notification_outbox WHERE order_id=? ORDER BY next_attempt_at DESC LIMIT 50', id) : NOTHING
  ]);
  if (!orders[0]) return null;
  return { order: { ...present(orders[0]), ...(hidden ? { owner_id_number: '', owner_phone: '', hidden } : {}), payments: payments.map(ringgit), appointments: appointments.map(flag), invoices: invoices.map(ringgit), order_status_events: events }, slots, notes, ...(staff ? { audit, notifications } : {}) };
}
