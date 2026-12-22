"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { canTransition, EDITABLE, formatMYR, ORDER_STATUSES, PRICE_MYR, RECHECK_FEE_MYR, STATUS_LABELS, TIME_ZONE, TRANSITIONS, type AppRole, type CanonicalOrderStatus } from "@/lib/domain";
import { site } from "@/data/site";
import { malaysiaDate } from "@/lib/fitting";
import { Facts, longDate, readableId, VehicleOrderForm } from "./VehicleOrderForm";

type Order = {
  id: string; status: CanonicalOrderStatus; vehicle_registration: string; vehicle_brand: string; owner_name: string; created_at: string;
  owner_phone: string; email?: string; registration_date?: string; owner_id_number?: string; geran_type?: string | null; geran_deleted_at?: string | null; recheck_fee_sen?: number | null;
  payments?: { id: string; kind: string; amount: number; status: string }[];
  invoices?: { id: string; invoice_number: string }[];
  appointments?: { id: string; scheduled_at: string; active: boolean }[];
  order_status_events?: { id: string; status: CanonicalOrderStatus; note: string | null; created_at: string }[];
};
type Detail = {
  role: AppRole; order: Order;
  slots?: { id: string; starts_at: string }[];
  notes?: { id: string; note: string; created_at: string }[];
  audit?: { id: string; action: string; created_at: string }[];
  notifications?: { id: string; event: string; status: string; attempts: number; last_error?: string }[];
};
type List = { role: AppRole; orders: Order[]; count: number; counts?: Record<string, number>; slots?: { id: string; starts_at: string }[] };

const when = (value: string) => new Date(value).toLocaleString("en-MY", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const fields = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)); };
async function request<T>(path: string, data?: unknown): Promise<T> {
  const response = await fetch(path, data === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const body = await response.json().catch(() => ({})) as T & { error?: string };
  if (response.status === 401) throw new SignedOut(body.error);
  if (!response.ok) throw new Error(body.error || "Please try again.");
  return body;
}
class SignedOut extends Error {}
const act = <T,>(action: string, orderId: string | null, data: Record<string, unknown> = {}) => request<{ result: T }>("/api/operations/", { action, orderId, data }).then((body) => body.result);
const sendGeran = async (orderId: string, file: Blob) => {
  const response = await fetch(`/api/operations/geran/?id=${orderId}`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  if (response.status === 401) throw new SignedOut();
  if (!response.ok) throw new Error((await response.json().catch(() => ({})) as { error?: string }).error || "Your geran did not upload. Please try again.");
};
const pay = async (orderId: string) => { window.location.assign((await request<{ checkoutUrl: string }>("/api/payments/", { orderId })).checkoutUrl); };

export function OrderApp({ mode = "customer", initialId = "", duitnowQr = false }: { mode?: "customer" | "admin" | "installer"; initialId?: string; duitnowQr?: boolean }) {
  const [list, setList] = useState<List | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selected, setSelected] = useState(initialId);
  const [signedOut, setSignedOut] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const [orders, order] = await Promise.all([
        request<List>(`/api/operations/?q=${encodeURIComponent(search)}&status=${status}&page=${page}`),
        selected ? request<Detail>(`/api/operations/?id=${selected}`) : null
      ]);
      setList(orders); setDetail(order);
    } catch (error) {
      if (error instanceof SignedOut) setSignedOut(true);
      else { setMessage(error instanceof Error ? error.message : "Unable to load orders."); setList((current) => current || { role: "customer", orders: [], count: 0 }); }
    }
  }, [search, status, page, selected]);
  useEffect(() => { void load(); }, [load]);

  async function run(work: () => Promise<unknown>, done = "Saved.") {
    setBusy(true); setMessage("");
    try { await work(); setMessage(done); await load(); }
    catch (error) { if (error instanceof SignedOut) setSignedOut(true); else setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }

  if (signedOut) return <SignInPanel />;
  if (!list) return <p role="status">{message || "Loading…"}</p>;
  const { role } = list, staff = role === "admin" || role === "operator";
  if ((mode === "admin" && !staff) || (mode === "installer" && role === "customer")) return <p className="notice">Your account does not have access to this page.</p>;

  const order = detail?.order;
  const customer = mode === "customer" && role === "customer";
  const editing = customer && order && EDITABLE.includes(order.status) ? order : undefined;
  const reason = order?.order_status_events?.filter((event) => event.status === "details_needed").at(-1)?.note;
  const booked = order?.appointments?.find((appointment) => appointment.active);

  /* One button takes the customer from their details to ToyyibPay, or sends corrected details back for checking. */
  const submit = (data: Record<string, unknown>, geran: Blob | null) => void run(async () => {
    const saved = await act<{ id: string }>("draft", editing?.id || null, data);
    if (geran) await sendGeran(saved.id, geran);
    setSelected(saved.id);
    if (editing?.recheck_fee_sen) return pay(saved.id);
    if (editing?.status === "details_needed") return act("transition", saved.id, { status: "admin_review" });
    if (editing?.status !== "payment_pending") await act("transition", saved.id, { status: "payment_pending" });
    await pay(saved.id);
  }, editing?.status === "details_needed" && !editing.recheck_fee_sen ? "Thank you. We will check your details again." : "Opening ToyyibPay…");

  return <div>
    <p><button className="btn-light" disabled={busy} onClick={() => void run(async () => { await request("/api/auth/logout/", {}); window.location.assign("/order/?account=1"); }, "Signed out.")}>Sign out</button></p>
    <p role="status" aria-live="polite" className={message ? "notice" : undefined}>{message}</p>

    {customer && !list.count ? null : <section className="panel">
      <h2>{customer ? "Your orders" : "Find orders"}</h2>
      {customer ? null : <label className="field">{role === "installer" ? "Exact plate number or full order number" : "Plate, name, email, phone or order number"}<input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label>}
      {staff ? <>
        <label className="field">Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="">All</option>{ORDER_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]} ({list.counts?.[value] || 0})</option>)}</select></label>
        <p><a className="btn-light" href={`/api/operations/export/?q=${encodeURIComponent(search)}&status=${status}`}>Download as CSV</a></p>
      </> : null}
      <div className="grid">{list.orders.map((item) => <button className="btn-light" key={item.id} aria-pressed={item.id === selected} onClick={() => { setSelected(item.id); setMessage(""); }}>{item.vehicle_registration} · {STATUS_LABELS[item.status]}</button>)}</div>
      {list.orders.length ? null : <p>{role === "installer" && search.length < 3 ? "Type the plate number to find the order." : "No matching orders."}</p>}
      {list.count > 25 ? <p><button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button> <button disabled={(page + 1) * 25 >= list.count} onClick={() => setPage(page + 1)}>Next</button></p> : null}
      {customer && selected ? <p><button className="btn-light" onClick={() => { setSelected(""); setMessage(""); }}>Order for another car</button></p> : null}
    </section>}

    {customer && (!selected || editing) ? <section className="panel">
      <h2>{!editing ? "New order" : editing.status === "details_needed" ? "Fix your details" : "Finish your order"}</h2>
      {editing?.status === "details_needed" ? <><p className="notice">{reason}</p>{editing.recheck_fee_sen ? <p>JPJ’s check failed because of these details. Our {formatMYR(editing.recheck_fee_sen / 100)} recheck fee covers another check and our time. This is our fee, not a JPJ charge.</p> : null}</> : <p>{formatMYR(PRICE_MYR)} per car, installed. Pay by online banking{duitnowQr ? " or DuitNow QR" : ""}.</p>}
      <VehicleOrderForm key={editing?.id || "new"} order={editing} busy={busy} button={editing?.recheck_fee_sen ? `Pay ${formatMYR(editing.recheck_fee_sen / 100)} and send` : editing?.status === "details_needed" ? "Send corrected details" : "Continue to payment"} save={submit} />
      {editing && canTransition(editing.status, "cancelled", role) ? <button className="btn-light" disabled={busy} onClick={() => void run(() => act("transition", editing.id, { status: "cancelled" }), "Order cancelled.")}>Cancel this order</button> : null}
    </section> : null}

    {order && !editing ? <section className="panel">
      <h2>{order.vehicle_registration} · {STATUS_LABELS[order.status]}</h2>
      {staff ? <div className="compare"><Geran order={order} /><Facts rows={[["Plate number", order.vehicle_registration], ["Brand", order.vehicle_brand], ["Registration date", longDate(order.registration_date)], ["Owner", order.owner_name], ["IC or SSM number", order.owner_id_number ? readableId(order.owner_id_number) : "Deleted"], ["Mobile", order.owner_phone], ["Email", order.email]]} /></div> : <p>{order.vehicle_brand}<br />{order.owner_name}</p>}
      <p className="small">Order number {order.id}</p>
    </section> : null}

    {order && staff ? <section className="panel">
      <h3>{order.status === "admin_review" ? "Check the geran before you pay RM5" : "Move this order on"}</h3>
      {TRANSITIONS[order.status].filter((to) => canTransition(order.status, to, role) && to !== "appointment_scheduled" && to !== "installed").map((to) => <form key={to} onSubmit={(event) => { const data = fields(event); void run(() => act("transition", order.id, { ...data, status: to, geran_matches: to === "submitted_to_jpjeplate" })); }}>
        {to === "submitted_to_jpjeplate" ? <><p>Tick each line that matches the geran. If one is wrong, ask the customer to fix it and do not open the portal.</p>{["Plate number", "Brand", "Registration date", "Owner’s name", "IC or SSM number"].map((label) => <label className="tick" key={label}><input type="checkbox" required /> {label}</label>)}</> : null}
        {to === "details_needed" ? <label className="field">What must the customer fix?<textarea name="note" placeholder="The IC number does not match your geran." required minLength={3} maxLength={2000} /></label> : null}
        {to === "details_needed" ? <label className="tick"><input type="checkbox" name="recheck_fee" /> The RM5 check on the portal failed because of the customer’s details. Charge our {formatMYR(RECHECK_FEE_MYR)} recheck fee.</label> : null}
        <button className="btn-light" disabled={busy}>{to === "details_needed" ? "Ask customer to fix details" : to === "submitted_to_jpjeplate" ? "All match, submitted to JPJePlate" : to === "cancelled" ? "Cancel order" : STATUS_LABELS[to]}</button>
      </form>)}
      {role === "admin" ? <details><summary>Correct a mistake</summary><form onSubmit={(event) => { const data = fields(event); void run(() => act("transition", order.id, { ...data, correction: true })); }}>
        <label className="field">Set status to<select name="status">{ORDER_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}</select></label>
        <label className="field">Reason (the customer can see this)<textarea name="note" required minLength={10} maxLength={2000} /></label>
        <button disabled={busy}>Correct status</button>
      </form></details> : null}
    </section> : null}

    {order && role !== "installer" && (order.payments?.length || staff) ? <section className="panel">
      <h3>Payment</h3>
      {order.payments?.map((payment) => <p key={payment.id}>{payment.kind === "recheck" ? "Recheck fee " : ""}{formatMYR(payment.amount)} · {payment.status === "verified" ? "Paid" : "Not paid yet"}</p>)}
      {order.invoices?.map((invoice) => <p key={invoice.id}><a href={`/api/operations/invoice/?id=${invoice.id}`}>Download receipt</a></p>)}
      {staff && order.payments?.some((payment) => payment.status !== "verified") ? <button className="btn-light" disabled={busy} onClick={() => void run(() => request("/api/payments/reconcile/", { orderId: order.id }), "Checked with ToyyibPay.")}>Check with ToyyibPay</button> : null}
      {staff && order.recheck_fee_sen ? <p>Recheck fee of {formatMYR(order.recheck_fee_sen / 100)} is due. To waive it, move the order on yourself.</p> : null}
      {role === "admin" && (order.status === "payment_pending" || order.recheck_fee_sen) ? <details><summary>Paid, but not showing here?</summary><form onSubmit={(event) => { const { billCode } = fields(event); void run(() => request("/api/payments/reconcile/", { orderId: order.id, billCode })); }}><label className="field">Bill code from ToyyibPay<input name="billCode" required pattern="[a-zA-Z0-9]{4,64}" /></label><button disabled={busy}>Check this bill</button></form></details> : null}
    </section> : null}

    {order && ["arrived_workshop", "appointment_scheduled"].includes(order.status) ? <section className="panel">
      <h3>Fitting</h3>
      {booked ? <p><b>{when(booked.scheduled_at)}</b></p> : null}
      <p>{site.workshop.name}<br />{site.workshop.address}</p>
      {role === "installer" ? null : detail?.slots?.length ? <form onSubmit={(event) => { const data = fields(event); void run(() => act("book", order.id, data), "Fitting booked. We have emailed you the time."); }}>
        <label className="field">{booked ? "Change to" : "Choose a time"}<select name="slot_id" required>{byDay(detail.slots).map(([day, times]) => <optgroup key={day} label={day}>{times.map((slot) => <option key={slot.id} value={slot.id}>{shortWhen(slot.starts_at)}</option>)}</optgroup>)}</select></label>
        <button className="btn" disabled={busy}>{booked ? "Change time" : "Book this time"}</button>
      </form> : <p>No {booked ? "other " : ""}times are open right now.</p>}
      {role !== "customer" && order.status === "appointment_scheduled" ? <form onSubmit={(event) => { const data = fields(event); void run(async () => { await act("fitted", order.id, { ...data, matched: data.matched === "on" }); if (role === "installer") setSelected(""); }, "Marked as fitted."); }}>
        <label><input type="checkbox" name="matched" required /> I matched the customer and car to this order.</label>
        <label className="field">Note (the customer can see this)<textarea name="note" maxLength={2000} /></label>
        <button className="btn" disabled={busy}>Mark as fitted</button>
      </form> : null}
    </section> : null}

    {order?.order_status_events?.length ? <section className="panel">
      <h3>Progress</h3>
      {order.order_status_events.map((event) => <p key={event.id}>{STATUS_LABELS[event.status]}{event.note ? `: ${event.note}` : ""}<br /><small>{when(event.created_at)}</small></p>)}
      {detail?.notes?.map((note) => <p key={note.id}>{note.note}<br /><small>{when(note.created_at)}</small></p>)}
      {role === "customer" && order.status === "installed" ? <button className="btn-light" disabled={busy} onClick={() => void run(async () => setSelected((await act<{ id: string }>("replacement", order.id)).id))}>Order replacement plates</button> : null}
    </section> : null}

    {order && staff ? <section className="panel">
      <h3>Notes and history</h3>
      <form onSubmit={(event) => { const form = event.currentTarget, data = fields(event); void run(async () => { await act("note", order.id, { ...data, customer_visible: data.customer_visible === "on" }); form.reset(); }); }}>
        <label className="field">Note<textarea name="note" required maxLength={2000} /></label>
        <label><input name="customer_visible" type="checkbox" /> The customer can see this</label>
        <p><button disabled={busy}>Add note</button></p>
      </form>
      <details><summary>Emails</summary>{detail?.notifications?.map((item) => <p key={item.id}>{item.event.replaceAll("_", " ")} · {item.status}{item.last_error ? ` · ${item.last_error}` : ""}</p>)}</details>
      <details><summary>Activity</summary>{detail?.audit?.map((item) => <p key={item.id}>{item.action.replaceAll("_", " ")} · {when(item.created_at)}</p>)}</details>
    </section> : null}

    {staff ? <SlotPanel slots={list.slots} busy={busy} run={run} /> : null}
  </div>;
}

function Geran({ order }: { order: Order }) {
  const url = `/api/operations/geran/?id=${order.id}`;
  if (!order.geran_type) return <p>{order.geran_deleted_at ? `Geran deleted on ${when(order.geran_deleted_at)}.` : "No geran yet."}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a private photo that must not pass through the image optimiser
  return <div>{order.geran_type === "application/pdf" ? null : <img className="geran" src={url} alt="Geran" />}<p><a href={url} target="_blank" rel="noreferrer">Open the geran {order.geran_type === "application/pdf" ? "PDF" : "full size"}</a></p></div>;
}

function SignInPanel() {
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  return <div className="panel"><h2>Sign in with your email</h2><p>We will send you a link. No password needed.</p>
    <form onSubmit={(event) => { const { email } = fields(event); setBusy(true); setMessage(""); void request<{ message: string }>("/api/auth/login/", { email }).then((body) => setMessage(body.message)).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Please try again.")).finally(() => setBusy(false)); }}>
      <label className="field">Email address<input name="email" type="email" autoComplete="email" required /></label>
      <button className="btn" disabled={busy}>Send my link</button>
    </form>
    <p role="status">{message}</p></div>;
}

type Slot = { id: string; starts_at: string };
const dayOf = (value: string) => new Date(value).toLocaleDateString("en-MY", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });
const shortWhen = (value: string) => new Date(value).toLocaleString("en-MY", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const timeOf = (value: string) => new Date(value).toLocaleTimeString("en-MY", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const byDay = (slots: Slot[]) => {
  const days = new Map<string, Slot[]>();
  for (const slot of slots) days.set(dayOf(slot.starts_at), [...(days.get(dayOf(slot.starts_at)) || []), slot]);
  return [...days];
};

function SlotPanel({ slots = [], busy, run }: { slots?: Slot[]; busy: boolean; run: (work: () => Promise<unknown>, done?: string) => Promise<void> }) {
  return <section className="panel"><h3>Fitting times you offer</h3>
    <p>Your usual times open by themselves for the next 3 weeks. Close the days you are away, such as public holidays. Fittings already booked stay booked.</p>
    {byDay(slots).map(([day, times]) => <details key={day}><summary>{day} ({times.length} free)</summary>
      <p><button disabled={busy} onClick={() => void run(() => act("close_day", null, { date: malaysiaDate(Date.parse(times[0].starts_at)) }), `${day} closed.`)}>Close this day</button></p>
      {times.map((slot) => <p key={slot.id}>{timeOf(slot.starts_at)} <button disabled={busy} onClick={() => void run(() => act("slot", null, { slot_id: slot.id }), "Time closed.")}>Close</button></p>)}
    </details>)}
    <form onSubmit={(event) => { const data = fields(event); void run(() => act("slot", null, { starts_at: `${data.starts_at}:00+08:00`, capacity: Number(data.capacity) }), "Time added."); }}>
      <label className="field">Date and time<input type="datetime-local" name="starts_at" required /></label>
      <label className="field">How many cars<input type="number" name="capacity" min={1} max={20} defaultValue={1} required /></label>
      <button disabled={busy}>Add time</button>
    </form></section>;
}
