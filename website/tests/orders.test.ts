import test from 'node:test';
import assert from 'node:assert/strict';
import { testDb } from './sqlite.ts';
import type { Db } from '../lib/db.ts';
import { addNote, addSlot, awaitsPapers, bookFitting, closeDay, closeSlot, confirmPayment, findForInstaller, getOrder, hidesPapers, listOrders, markFitted, OrderError, orderDetail, orderForInstaller, readDetails, releasePayment, remindGeran, requestReplacement, reservePayment, saveDraft as saveDetails, sendPapers, setGeran, storeBill, transition, type Actor } from '../lib/orders.ts';
import { keepGuestOrders, sessionUser, signIn, createSignInToken, startGuest, linksForPlate } from '../lib/accounts.ts';
import { malaysiaDate, usualTimes } from '../lib/fitting.ts';

const customer: Actor = { id: 'c1', role: 'customer' }, stranger: Actor = { id: 'c2', role: 'customer' }, admin: Actor = { id: 'a1', role: 'admin' }, installer: Actor = { id: 'i1', role: 'installer' };
const details = { vehicle_registration: 'jb 2026 j', vehicle_brand: 'BYD', registration_date: '2026-01-31', owner_name: 'Test Owner', owner_phone: '60123456789', owner_id_number: '901010-10-1010', details_confirmed: true, fee_agreed: true, no_change_of_mind: true };
function setup() {
  const db = testDb();
  for (const id of ['c1', 'c2', 'a1', 'i1']) db.raw.prepare("INSERT INTO users(id,email,created_at) VALUES(?,?,'2026-01-01')").run(id, `${id}@example.test`);
  return db;
}
const events = (db: ReturnType<typeof testDb>, id: string) => db.raw.prepare('SELECT event FROM notification_outbox WHERE order_id=? ORDER BY rowid').all(id).map(row => row.event);
/** Saves details and adds a geran, as the order form does. */
async function saveDraft(db: Db, actor: Actor, id: string | null, input: Record<string, unknown>) {
  const saved = await saveDetails(db, actor, id, input);
  await setGeran(db, saved.id, actor, `geran/${saved.id}/file`, 'image/jpeg');
  return saved;
}
const statusOf = async (db: Db, id: string) => (await getOrder(db, id))?.status;
async function paid(db: Db, bill = 'bill1') {
  const { id } = await saveDraft(db, customer, null, { ...details, vehicle_registration: `JB${bill.replace(/\D/g, '')}` });
  await transition(db, id, customer, 'payment_pending');
  await reservePayment(db, id, customer);
  await storeBill(db, id, null, bill, 'live');
  await confirmPayment(db, id, bill, `ref-${bill}`, 16800);
  return id;
}
async function arrived(db: Db, bill?: string) {
  const id = await paid(db, bill);
  await transition(db, id, admin, 'submitted_to_jpjeplate', '', { geranMatches: true });
  await transition(db, id, admin, 'arrived_workshop');
  return id;
}
const soon = (hours = 48) => new Date(Date.now() + hours * 3600000).toISOString();

test('a full order: details, payment, plates, fitting', async () => {
  const db = setup(), id = await paid(db);
  assert.equal(await statusOf(db, id), 'admin_review');
  await assert.rejects(transition(db, id, admin, 'submitted_to_jpjeplate'), /Geran/);
  await transition(db, id, admin, 'submitted_to_jpjeplate', '', { geranMatches: true });
  await transition(db, id, admin, 'in_production');
  await transition(db, id, admin, 'arrived_workshop');
  await addSlot(db, admin, soon(), 1);
  const slot = (await orderDetail(db, id, false))!.slots[0];
  await bookFitting(db, id, customer, String(slot.id));
  await assert.rejects(markFitted(db, id, installer, false, ''), /match/);
  await markFitted(db, id, installer, true, 'Done');
  assert.equal(await statusOf(db, id), 'installed');
  assert.deepEqual(events(db, id), ['order_received', 'payment_confirmed', 'staff_order_paid', 'submitted_for_production', 'plate_arrived', 'appointment_confirmed', 'staff_fitting_booked', 'installation_completed']);
  assert.equal((await orderDetail(db, id, false))!.order.invoices.length, 1);
  const replacement = await requestReplacement(db, id, customer, 'rear');
  assert.deepEqual(await requestReplacement(db, id, customer, 'rfid_front'), replacement);
  const { item, price_sen } = (await getOrder(db, replacement.id))!;
  assert.deepEqual([item, price_sen], ['rfid_front', 16800]);
  await assert.rejects(requestReplacement(db, id, customer, 'all'), /Choose what/);
});
test('details are cleaned and checked as the JPJePlate portal needs them', () => {
  assert.deepEqual(readDetails(details), { plate: 'JB 2026 J', brand: 'BYD', registered: '2026-01-31', owner: 'Test Owner', phone: '60123456789', idNumber: '901010101010' });
  assert.equal(readDetails({ ...details, owner_id_number: '123456-X' }).idNumber, '123456X');
  const bad = { vehicle_registration: 'JB<1>', vehicle_brand: '', registration_date: '2999-01-01', owner_name: 'A', owner_phone: '12345', owner_id_number: '90101010101', details_confirmed: false, fee_agreed: false, no_change_of_mind: false };
  for (const [field, value] of Object.entries(bad)) assert.throws(() => readDetails({ ...details, [field]: value }), OrderError, field);
});
test('customers cannot touch each other’s orders, skip payment or do staff steps', async () => {
  const db = setup(), { id } = await saveDraft(db, customer, null, details);
  await assert.rejects(saveDraft(db, stranger, id, details));
  await assert.rejects(transition(db, id, stranger, 'cancelled'));
  await transition(db, id, customer, 'payment_pending');
  for (const actor of [customer, admin]) await assert.rejects(transition(db, id, actor, 'admin_review'));
  await assert.rejects(transition(db, id, admin, 'installed', 'A long enough reason', { correction: true }), /not been paid/);
  await assert.rejects(addNote(db, id, customer, 'Hi', true));
  await assert.rejects(addSlot(db, customer, soon(), 1));
  await assert.rejects(listOrders(db, installer, { search: '', status: '', limit: 10, offset: 0 }));
  assert.equal((await listOrders(db, stranger, { search: '', status: '', limit: 10, offset: 0 })).count, 0);
  assert.equal((await listOrders(db, customer, { search: '', status: '', limit: 10, offset: 0 })).count, 1);
});
test('a payment counts once, for the exact bill and amount', async () => {
  const db = setup(), { id } = await saveDraft(db, customer, null, details);
  await transition(db, id, customer, 'payment_pending');
  assert.equal((await reservePayment(db, id, customer)).created, true);
  assert.equal((await reservePayment(db, id, customer)).created, false);
  await storeBill(db, id, null, 'bill1', 'live');
  await assert.rejects(storeBill(db, id, null, 'bill2', 'live'));
  await assert.rejects(confirmPayment(db, id, 'bill1', 'ref', 16700));
  await assert.rejects(confirmPayment(db, id, 'other', 'ref', 16800));
  // ToyyibPay can send the same callback twice at the same moment.
  const results = await Promise.all([confirmPayment(db, id, 'bill1', 'ref', 16800), confirmPayment(db, id, 'bill1', 'ref', 16800)]);
  assert.deepEqual(results.map(result => result.duplicate).sort(), [false, true]);
  await assert.rejects(confirmPayment(db, id, 'bill1', 'ref-2', 16800), /second payment/);
  assert.deepEqual(events(db, id), ['order_received', 'payment_confirmed', 'staff_order_paid']);
});
test('a refused bill can be tried again, a real bill cannot be dropped', async () => {
  const db = setup(), { id } = await saveDraft(db, customer, null, details);
  await transition(db, id, customer, 'payment_pending');
  assert.equal((await reservePayment(db, id, customer)).created, true);
  await releasePayment(db, id, 'KEY-DID-NOT-EXIST');
  assert.equal((await reservePayment(db, id, customer)).created, true);
  await storeBill(db, id, null, 'bill1', 'live');
  await assert.rejects(releasePayment(db, id, 'late'));
});
test('a payment after cancelling is recorded but does not reopen the order', async () => {
  const db = setup(), { id } = await saveDraft(db, customer, null, details);
  await transition(db, id, customer, 'payment_pending');
  await reservePayment(db, id, customer); await storeBill(db, id, null, 'bill1', 'live');
  await transition(db, id, customer, 'cancelled');
  await confirmPayment(db, id, 'bill1', 'ref', 16800);
  assert.equal(await statusOf(db, id), 'cancelled');
  assert.equal((await orderDetail(db, id, true))!.order.payments[0].status, 'verified');
});
const pick = { vehicle_registration: 'JB 7', owner_phone: '60123456789', geran_later: true, details_confirmed: true, fee_agreed: true, no_change_of_mind: true };
async function paidWithoutGeran(db: Db) {
  const { id } = await saveDetails(db, customer, null, pick);
  await transition(db, id, customer, 'payment_pending');
  await reservePayment(db, id, customer); await storeBill(db, id, null, 'bill7', 'live');
  await confirmPayment(db, id, 'bill7', 'ref-7', 16800);
  return id;
}
test('a customer can pay first and send the geran later, and nothing is ordered before it comes', async () => {
  const db = setup();
  await assert.rejects(saveDetails(db, customer, null, { ...pick, no_change_of_mind: false }), /cancellation/);
  await assert.rejects(saveDetails(db, customer, null, { ...pick, vehicle_registration: '' }), /plate/);
  const id = await paidWithoutGeran(db), order = (await getOrder(db, id))!;
  assert.equal(order.status, 'details_needed');
  assert.ok(awaitsPapers(order));
  assert.equal((await listOrders(db, admin, { search: '', status: '', limit: 10, offset: 0 })).orders[0].geran_due, 1);
  assert.deepEqual(events(db, id), ['order_received', 'geran_needed', 'staff_paid_no_geran', 'geran_reminder', 'geran_reminder', 'geran_reminder']);
  const due = db.raw.prepare("SELECT next_attempt_at AS at FROM notification_outbox WHERE event='geran_reminder' ORDER BY rowid").all().map(row => String(row.at));
  assert.deepEqual(due.map(at => Math.round((Date.parse(at) - Date.parse(due[0])) / 86400000)), [0, 2, 6]);
  assert.ok(due.every(at => at.endsWith('T02:00:00.000Z') && Date.parse(at) > Date.now()));
  for (const actor of [customer, admin]) await assert.rejects(transition(db, id, actor, 'admin_review'), /missing/);
  await assert.rejects(saveDetails(db, customer, id, pick));
  await saveDetails(db, customer, id, { ...details, fee_agreed: undefined, no_change_of_mind: undefined });
  await assert.rejects(transition(db, id, customer, 'admin_review'), /missing/, 'details without the geran');
  await setGeran(db, id, customer, `geran/${id}/file`, 'image/jpeg');
  await transition(db, id, customer, 'admin_review');
  assert.deepEqual(events(db, id).slice(-2), ['staff_paid_no_geran', 'staff_details_updated'], 'reminders are gone');
  await transition(db, id, admin, 'submitted_to_jpjeplate', '', { geranMatches: true });
});
test('the emailed upload link sends the geran once and does nothing else', async () => {
  const db = setup(), id = await paidWithoutGeran(db), other = await paid(db);
  await remindGeran(db, id, admin);
  await assert.rejects(remindGeran(db, other, admin));
  await assert.rejects(sendPapers(db, other, details, 'k', 'image/png'), /already/);
  await assert.rejects(sendPapers(db, id, { ...details, owner_id_number: '1' }, 'k', 'image/png'));
  await sendPapers(db, id, { ...details, vehicle_registration: 'JB 7', owner_phone: '' }, `geran/${id}/x`, 'image/png');
  const order = (await getOrder(db, id))!;
  assert.deepEqual([order.status, order.owner_phone, order.geran_type], ['admin_review', '60123456789', 'image/png']);
  await assert.rejects(sendPapers(db, id, details, 'k', 'image/png'), /already/);
});
test('cancelling a paid order without a geran stops the reminders', async () => {
  const db = setup(), id = await paidWithoutGeran(db);
  await transition(db, id, admin, 'cancelled');
  assert.ok(!events(db, id).includes('geran_reminder'));
});
test('staff ask for a fix, the customer sends it back without paying again', async () => {
  const db = setup(), id = await paid(db);
  await assert.rejects(saveDraft(db, customer, id, details), OrderError, 'locked while being checked');
  await assert.rejects(transition(db, id, admin, 'details_needed'), /fix/);
  await transition(db, id, admin, 'details_needed', 'IC number does not match');
  await saveDraft(db, customer, id, { ...details, owner_id_number: '911111111111' });
  await transition(db, id, customer, 'admin_review');
  assert.equal((await getOrder(db, id))?.owner_id_number, '911111111111');
  assert.deepEqual(events(db, id).slice(-2), ['details_needed', 'staff_details_updated']);
});
test('two quick saves make one order, and clashing changes do not lose either', async () => {
  const db = setup();
  const [first, second] = await Promise.all([saveDetails(db, customer, null, details), saveDetails(db, customer, null, details)]);
  assert.equal(first.id, second.id);
  await Promise.all([addNote(db, first.id, admin, 'One', false), addNote(db, first.id, admin, 'Two', true), addNote(db, first.id, admin, 'Three', false)]);
  assert.equal((await orderDetail(db, first.id, true))!.notes.length, 3);
  assert.deepEqual((await orderDetail(db, first.id, false))!.notes.map(note => note.note), ['Two']);
});
test('a fitting time cannot be overbooked, and changing it frees the old one', async () => {
  const db = setup(), one = await arrived(db, 'bill1'), two = await arrived(db, 'bill2');
  await addSlot(db, admin, soon(48), 1); await addSlot(db, admin, soon(72), 1);
  const [a, b] = (await orderDetail(db, one, false))!.slots.map(slot => String(slot.id));
  const results = await Promise.allSettled([bookFitting(db, one, customer, a), bookFitting(db, two, customer, a)]);
  assert.deepEqual(results.map(result => result.status).sort(), ['fulfilled', 'rejected']);
  const [winner, loser] = results[0].status === 'fulfilled' ? [one, two] : [two, one];
  await bookFitting(db, winner, customer, b);
  await bookFitting(db, loser, customer, a);
  await assert.rejects(bookFitting(db, loser, customer, b));
  await closeSlot(db, admin, a);
  await assert.rejects(bookFitting(db, winner, customer, a));
});
test('usual fitting times are every 30 minutes, Monday to Saturday noon, and never in the past', () => {
  // Friday 1 January 2027, 4:10 pm in Malaysia.
  const times = usualTimes(Date.parse('2027-01-01T16:10:00+08:00')).map(time => new Date(Date.parse(time) + 8 * 3600000).toISOString().slice(0, 16));
  assert.deepEqual(times.slice(0, 10), ['2027-01-01T16:30', '2027-01-01T17:00', ...['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'].map(time => `2027-01-02T${time}`), '2027-01-04T09:00']);
  assert.equal(times.filter(time => time.startsWith('2027-01-04')).length, 17);
});
test('usual times open by themselves, and a closed day stays closed', async () => {
  const db = setup(), id = await arrived(db), read = async () => (await orderDetail(db, id, false))!.slots.map(slot => String(slot.starts_at));
  const before = await read(), day = malaysiaDate(Date.parse(before.at(-1)!));
  assert.deepEqual(before, usualTimes());
  await assert.rejects(closeDay(db, customer, day));
  await closeDay(db, admin, day);
  const after = await read();
  assert.ok(after.length && after.length < before.length && after.every(time => malaysiaDate(Date.parse(time)) !== day));
});
test('installers find only exact plates and never see IC numbers or contacts', async () => {
  const db = setup(), id = await arrived(db, 'bill77');
  assert.equal((await findForInstaller(db, 'JB7')).length, 0);
  assert.equal((await findForInstaller(db, 'jb 77')).length, 1);
  const seen = JSON.stringify([await findForInstaller(db, 'JB77'), await orderForInstaller(db, (await getOrder(db, id))!)]);
  for (const secret of ['901010101010', '60123456789', 'example.test']) assert.ok(!seen.includes(secret), secret);
  // Lists, exports and search results leave the IC number out too.
  assert.ok(!JSON.stringify(await listOrders(db, admin, { search: '', status: '', limit: 10, offset: 0 })).includes('901010101010'));
});
test('a geran must be a photo or PDF; the file is locked while staff check it', async () => {
  const db = setup(), { id } = await saveDetails(db, customer, null, details);
  await assert.rejects(setGeran(db, id, stranger, 'x', 'image/jpeg'));
  await assert.rejects(setGeran(db, id, customer, 'x', 'text/html'));
  await setGeran(db, id, customer, 'x', 'application/pdf');
  await transition(db, id, customer, 'payment_pending');
  const other = await paid(db, 'bill5');
  await assert.rejects(setGeran(db, other, customer, 'y', 'image/jpeg'), OrderError);
  assert.ok(!JSON.stringify(await orderDetail(db, id, true)).includes('geran_key'));
});
test('a failed check the customer caused: fix, pay the fee once, back to checking', async () => {
  const db = setup(), id = await paid(db);
  await transition(db, id, admin, 'submitted_to_jpjeplate', '', { geranMatches: true });
  await transition(db, id, admin, 'details_needed', 'IC does not match JPJ', { recheckFee: true });
  await saveDetails(db, customer, id, { ...details, owner_id_number: '911111111111' });
  await assert.rejects(transition(db, id, customer, 'admin_review'), /fee/);
  const { payment } = await reservePayment(db, id, customer);
  assert.deepEqual([payment.kind, payment.amount_sen], ['recheck', 1000]);
  await storeBill(db, id, null, 'fee1', 'live');
  await assert.rejects(confirmPayment(db, id, 'fee1', 'ref-fee', 16800));
  await confirmPayment(db, id, 'fee1', 'ref-fee', 1000);
  assert.equal((await confirmPayment(db, id, 'fee1', 'ref-fee', 1000)).duplicate, true);
  const order = await getOrder(db, id);
  assert.deepEqual([order?.status, order?.recheck_fee_sen], ['admin_review', null]);
  // A second failure starts a new fee. Staff can waive it by moving the order on.
  await transition(db, id, admin, 'details_needed', 'Still wrong', { recheckFee: true });
  assert.equal((await reservePayment(db, id, customer)).created, true);
  await transition(db, id, admin, 'admin_review');
  assert.equal((await getOrder(db, id))?.recheck_fee_sen, null);
});
test('only staff can charge a fee', async () => {
  const db = setup(), id = await paid(db);
  await assert.rejects(transition(db, id, customer, 'details_needed', 'Hello there', { recheckFee: true }));
});
test('one open order per plate, however it is spaced', async () => {
  const db = setup(); await paid(db, 'bill12');
  const { id } = await saveDraft(db, customer, null, { ...details, vehicle_registration: 'J B12' });
  await assert.rejects(transition(db, id, customer, 'payment_pending'), /already have/);
});
test('history cannot be rewritten', async () => {
  const db = setup(); await paid(db);
  for (const statement of ["UPDATE audit_events SET action='x'", 'DELETE FROM audit_events', 'DELETE FROM order_status_events']) assert.throws(() => db.raw.exec(statement), /immutable/);
});
test('staff see what is waiting, booked and paid, and can search the way people type', async () => {
  const db = setup(), id = await paid(db);
  const none = { search: '', status: '', limit: 10, offset: 0 }, find = async (search: string) => (await listOrders(db, admin, { ...none, search })).orders.length;
  let list = await listOrders(db, admin, none);
  assert.deepEqual([list.open?.map(item => item.id), list.fittings?.length, list.month?.orders], [[id], 0, 1]);
  await transition(db, id, admin, 'submitted_to_jpjeplate', '', { geranMatches: true }); await transition(db, id, admin, 'arrived_workshop');
  await bookFitting(db, id, customer, String((await listOrders(db, admin, none)).slots![0].id));
  list = await listOrders(db, admin, none);
  assert.deepEqual([list.open?.length, list.fittings?.map(item => item.id), Boolean(list.orders[0].fitting_at)], [0, [id], true]);
  const [saved] = list.orders, plate = String(saved.vehicle_registration).replace(/ /g, '').toLowerCase(), phone = `0${String(saved.owner_phone).slice(2)}`;
  for (const search of [plate, phone, `${phone.slice(0, 3)}-${phone.slice(3)}`, id.slice(0, 8).toUpperCase()]) assert.equal(await find(search), 1, search);
  for (const search of ['%', 'ZZZ', '0000000000']) assert.equal(await find(search), 0, search);
  const own = await listOrders(db, customer, none);
  assert.ok(!own.open && !own.fittings && !own.month && !own.slots, 'customers get none of this');
});
test('replacement parts are charged at their own price, which is fixed once the customer goes to pay', async () => {
  const db = setup(), look = async (id: string) => { const order = (await getOrder(db, id))!; return [order.item, order.price_sen]; };
  for (const [item, price] of [['set', 168], ['rear', 88], ['front', 128], ['both', 178], ['rfid', 78], ['rfid_rear', 128], ['rfid_front', 168]] as const) {
    const { id } = await saveDraft(db, customer, null, { ...details, item });
    assert.deepEqual(await look(id), [item, price * 100]);
  }
  const { id } = await saveDraft(db, customer, null, { ...details, item: 'rear' });
  await assert.rejects(saveDraft(db, customer, id, { ...details, item: 'free' }), /Choose what/);
  await transition(db, id, customer, 'payment_pending');
  await saveDraft(db, customer, id, { ...details, item: 'rfid' });
  assert.deepEqual(await look(id), ['rear', 8800]);
  assert.equal((await reservePayment(db, id, customer)).payment.amount_sen, 8800);
  await storeBill(db, id, null, 'bill88', 'live');
  await assert.rejects(confirmPayment(db, id, 'bill88', 'ref', 16800), /match/);
  await confirmPayment(db, id, 'bill88', 'ref', 8800);
  assert.equal((await listOrders(db, customer, { search: '', status: '', limit: 9, offset: 0 })).orders.find((order) => order.id === id)?.item, 'rear');
});
test('typing an email opens nothing that belongs to it, and only a proven address reaches a guest order', async () => {
  const db = setup(), enter = async (session: string) => { const user = (await sessionUser(db, session))!; return { user, actor: { id: user.id, role: 'customer', email: user.guest ? undefined : user.email } as Actor }; };
  const mine = (actor: Actor) => listOrders(db, actor, { search: '', status: '', limit: 9, offset: 0 }).then(({ orders }) => orders.map(({ id }) => id));
  const { id: theirs } = await saveDraft(db, customer, null, details);
  const device = await startGuest(db, 'c1@example.test', 'Siti'), { user, actor: guest } = await enter(device);
  assert.deepEqual([user.guest, user.role, user.staffRole, user.name], [true, 'customer', null, 'Siti']);
  assert.deepEqual(await mine(guest), []);
  await assert.rejects(saveDetails(db, guest, theirs, details), /not available/);
  await assert.rejects(transition(db, theirs, guest, 'cancelled'), /not available/);
  const { id } = await saveDraft(db, guest, null, { ...details, vehicle_registration: 'JWX 88' });
  assert.deepEqual(await mine(guest), [id]);
  // Two guests who type the same address stay apart.
  const other = (await enter(await startGuest(db, 'c1@example.test', null))).actor;
  assert.deepEqual(await mine(other), []);
  await assert.rejects(transition(db, id, other, 'cancelled'), /not available/);
  await assert.rejects(transition(db, id, { ...stranger, email: 'c2@example.test' }, 'cancelled'), /not available/);
  // The person who proves the address can follow it, without the papers.
  const { user: real, actor: proven } = await enter((await signIn(db, await createSignInToken(db, 'c1@example.test')))!);
  assert.equal(real.id, 'c1');
  assert.deepEqual((await mine(proven)).sort(), [theirs, id].sort());
  const order = (await getOrder(db, id))!;
  assert.deepEqual([hidesPapers(proven, order), hidesPapers(guest, order), hidesPapers(admin, order)], [true, false, false]);
  const { order: seen } = (await orderDetail(db, id, false, true))! as { order: Record<string, unknown> };
  assert.deepEqual([seen.owner_id_number, seen.owner_phone, seen.hidden, seen.email], ['', '', true, 'c1@example.test']);
  assert.deepEqual((await linksForPlate(db, 'JWX88', (value) => value)).map(({ email }) => email), ['c1@example.test']);
  // The same browser opening its own link keeps everything in one account.
  const session = (await signIn(db, await createSignInToken(db, 'c1@example.test')))!;
  await keepGuestOrders(db, device, session);
  assert.equal((await getOrder(db, id))!.user_id, 'c1');
  assert.equal(await sessionUser(db, device), null);
  // Opening someone else's link in the browser moves nothing.
  const guest2 = await startGuest(db, 'wrong@example.test', null), { id: kept } = await saveDraft(db, (await enter(guest2)).actor, null, { ...details, vehicle_registration: 'JZZ 1' });
  await keepGuestOrders(db, guest2, session);
  assert.notEqual((await getOrder(db, kept))!.user_id, 'c1');
});
