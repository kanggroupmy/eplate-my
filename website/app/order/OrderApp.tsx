"use client";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { setPlateNumber } from "@/components/plate/number";
import { canTransition, EDITABLE, formatMYR, ORDER_STATUSES, RECHECK_FEE_MYR, STATUS_LABELS, TIME_ZONE, TRANSITIONS, type AppRole, type CanonicalOrderStatus } from "@/lib/domain";
import { site } from "@/data/site";
import { malaysiaDate } from "@/lib/fitting";
import { canUsePlate, CarType, NOT_YET, NotYet } from "./CarType";
import { ChangePassword, StaffPassword } from "./StaffPassword";
import { OrderShell, Summary } from "./OrderShell";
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

/* Order pages ask as a customer even when staff are signed in, so staff can order and pay for their own car. */
let view = "customer";
const when = (value: string) => new Date(value).toLocaleString("en-MY", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const fields = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)); };
async function request<T>(path: string, data?: unknown): Promise<T> {
  const headers = { "X-View": view };
  const response = await fetch(path, data === undefined ? { headers } : { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const body = await response.json().catch(() => ({})) as T & { error?: string };
  if (response.status === 401) throw new SignedOut(body.error);
  if (!response.ok) throw new Error(body.error || "Please try again.");
  return body;
}
class SignedOut extends Error {}
const act = <T,>(action: string, orderId: string | null, data: Record<string, unknown> = {}) => request<{ result: T }>("/api/operations/", { action, orderId, data }).then((body) => body.result);
const sendGeran = async (orderId: string, file: Blob) => {
  const response = await fetch(`/api/operations/geran/?id=${orderId}`, { method: "POST", headers: { "X-View": view, "Content-Type": file.type }, body: file });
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
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [another, setAnother] = useState(false);
  const [changing, setChanging] = useState(false);
  const [returned, setReturned] = useState("");

  const load = useCallback(async () => {
    view = mode;
    try {
      const [orders, order] = await Promise.all([
        request<List>(`/api/operations/?q=${encodeURIComponent(search)}&status=${status}&page=${page}`),
        selected ? request<Detail>(`/api/operations/?id=${selected}`) : null
      ]);
      setList(orders); setDetail(order);
      if (order) setPlateNumber(order.order.vehicle_registration);
      else if (mode === "customer" && orders.role === "customer" && orders.orders[0] && !another) setSelected(orders.orders[0].id);
    } catch (error) {
      if (error instanceof SignedOut) setSignedOut(true);
      else { setFailed(true); setMessage(error instanceof Error ? error.message : "Unable to load orders."); setList((current) => current || { role: "customer", orders: [], count: 0 }); }
    }
  }, [search, status, page, selected, mode, another]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setReturned(new URLSearchParams(window.location.search).get("status_id") || ""); }, []);
  /* ToyyibPay tells our server about a payment moments after it sends the customer back, so keep looking for a while. */
  const confirming = mode === "customer" && returned === "1" && detail?.order.id === initialId && detail.order.status === "payment_pending";
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [confirming, load]);

  async function run(work: () => Promise<unknown>, done = "Saved.") {
    setBusy(true); setMessage(""); setFailed(false);
    try { await work(); setMessage(done); await load(); }
    catch (error) { if (error instanceof SignedOut) setSignedOut(true); else { setFailed(true); setMessage(error instanceof Error ? error.message : "Please try again."); } }
    finally { setBusy(false); }
  }

  const signOutNow = () => void run(async () => { await request("/api/auth/logout/", {}); window.location.assign(mode === "customer" ? "/order/?account=1" : "/admin/"); }, "Signed out.");
  if (signedOut) return mode === "customer" ? <Start returning={Boolean(initialId)} /> : <div className="panel"><h2>Sign in with your email</h2><EmailForm staff /></div>;
  if (!list || (selected && !detail && mode === "customer" && !message)) return mode === "customer" ? <OrderShell title="Your order"><p role="status">Loading…</p></OrderShell> : <p role="status">Loading…</p>;
  const { role } = list, staff = role === "admin" || role === "operator";
  if (mode !== "customer" && role === "customer") return <StaffPassword signOut={signOutNow} done={() => { setMessage(""); setFailed(false); void load(); }} />;
  if (mode === "admin" && !staff) return <p className="notice">Your account does not have access to this page.</p>;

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

  const signOut = <p><button className="btn-light" disabled={busy} onClick={signOutNow}>Sign out</button></p>;
  const notice = <p role="status" aria-live="polite" className={message ? `notice${failed ? " failed" : ""}` : undefined}>{message}</p>;
  const payment = order && role !== "installer" && (order.payments?.length || staff) ? <section className="panel">
      <h3>Payment</h3>
      {order.payments?.map((payment) => <p key={payment.id}>{payment.kind === "recheck" ? "Recheck fee " : ""}{formatMYR(payment.amount)} · {payment.status === "verified" ? "Paid" : "Not paid yet"}</p>)}
      {order.invoices?.map((invoice) => <p key={invoice.id}><a href={`/api/operations/invoice/?id=${invoice.id}`}>Download receipt</a></p>)}
      {staff && order.payments?.some((payment) => payment.status !== "verified") ? <button className="btn-light" disabled={busy} onClick={() => void run(() => request("/api/payments/reconcile/", { orderId: order.id }), "Checked with ToyyibPay.")}>Check with ToyyibPay</button> : null}
      {staff && order.recheck_fee_sen ? <p>Recheck fee of {formatMYR(order.recheck_fee_sen / 100)} is due. To waive it, move the order on yourself.</p> : null}
      {role === "admin" && (order.status === "payment_pending" || order.recheck_fee_sen) ? <details><summary>Paid, but not showing here?</summary><form onSubmit={(event) => { const { billCode } = fields(event); void run(() => request("/api/payments/reconcile/", { orderId: order.id, billCode })); }}><label className="field">Bill code from ToyyibPay<input name="billCode" required pattern="[a-zA-Z0-9]{4,64}" /></label><button disabled={busy}>Check this bill</button></form></details> : null}
    </section> : null;
  const fitting = order && ["arrived_workshop", "appointment_scheduled"].includes(order.status) ? <section className="panel">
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
    </section> : null;

  if (customer) {
    const others = <>
      {list.count ? <section className="panel" style={{ marginTop: 40 }}><h3>Your orders</h3>
        <div className="grid">{list.orders.map((item) => <button className="btn-light" key={item.id} aria-pressed={item.id === selected} onClick={() => { setAnother(false); setChanging(false); setSelected(item.id); setMessage(""); }}>{item.vehicle_registration} · {STATUS_LABELS[item.status]}</button>)}</div>
        {selected ? <button className="btn-light" onClick={() => { setAnother(true); setSelected(""); setMessage(""); setPlateNumber(""); }}>Order for another car</button> : null}
      </section> : null}
      <p style={{ marginTop: 28 }}><button className="lk" disabled={busy} onClick={signOutNow}>Sign out</button></p>
    </>;
    if (order?.status === "payment_pending" && order.geran_type && !changing) return <OrderShell title={confirming ? "Confirming your payment" : "Ready to pay"}>
      {notice}
      {confirming ? <p className="stop">ToyyibPay says you have paid. This page updates by itself, usually within a minute. Please don’t pay again.</p> : returned === "3" ? <p className="stop"><b>Your payment did not go through.</b> You can try again.</p> : null}
      <Summary rows={[["Plate", order.vehicle_registration], ["Car", order.vehicle_brand], ["Owner", order.owner_name], ["IC or SSM", readableId(order.owner_id_number)], ["Price", `RM${site.pricing.packagePrice}, installed`]]} />
      {confirming ? null : <>
        <p>You pay on ToyyibPay’s secure page, by online banking{duitnowQr ? " or DuitNow QR" : ""}.</p>
        <div className="row" style={{ marginTop: 24 }}><button className="btn alt" disabled={busy} onClick={() => { setMessage(""); setChanging(true); }}>Change details</button><button className="btn" disabled={busy} onClick={() => void run(() => pay(order.id), "Opening ToyyibPay…")}>Pay RM{site.pricing.packagePrice}</button></div>
        <p style={{ marginTop: 28 }}><button className="lk" disabled={busy} onClick={() => void run(() => act("transition", order.id, { status: "cancelled" }), "Order cancelled.")}>Cancel this order</button></p>
      </>}
      {others}
    </OrderShell>;
    if (!order || editing) {
      const fixing = editing?.status === "details_needed", fee = editing?.recheck_fee_sen ? formatMYR(editing.recheck_fee_sen / 100) : "";
      return <VehicleOrderForm key={editing?.id || "new"} order={editing} busy={busy} save={submit} before={list.count ? 0 : 2} last={fixing && !fee ? "Check and send" : undefined}
        button={fee ? `Pay ${fee} and send` : fixing ? "Send corrected details" : `Pay RM${site.pricing.packagePrice}`}
        intro={fixing ? <div className="stop"><p><b>Please fix this:</b> {reason}</p>{fee ? <p>JPJ’s check failed because of these details. Our {fee} recheck fee covers another check and our time. This is our fee, not a JPJ charge.</p> : null}</div> : undefined}
        after={<>{notice}{editing && canTransition(editing.status, "cancelled", role) ? <p style={{ marginTop: 22 }}><button className="lk" disabled={busy} onClick={() => void run(() => act("transition", editing.id, { status: "cancelled" }), "Order cancelled.")}>Cancel this order</button></p> : null}{others}</>} />;
    }
    const position = ORDER_STATUSES.indexOf(order.status);
    return <OrderShell title={STATUS_LABELS[order.status]}>
      {notice}
      {fitting}
      <ol className="tl">
        {order.order_status_events?.map((event) => <li className="on" key={event.id}><b>{STATUS_LABELS[event.status]}</b>{event.note ? <>{event.note}<br /></> : null}{when(event.created_at)}</li>)}
        {order.status === "cancelled" ? null : MILESTONES.filter(([status]) => ORDER_STATUSES.indexOf(status) > position).map(([status, hint]) => <li key={status}><b>{STATUS_LABELS[status]}</b>{hint}</li>)}
      </ol>
      {detail?.notes?.map((note) => <p className="stop" key={note.id}>{note.note}<br /><small>{when(note.created_at)}</small></p>)}
      <Summary rows={[["Plate", order.vehicle_registration], ["Car", order.vehicle_brand], ["Owner", order.owner_name], ["Order number", order.id]]} />
      {payment}
      {order.status === "installed" ? <button className="btn alt" disabled={busy} onClick={() => void run(async () => setSelected((await act<{ id: string }>("replacement", order.id)).id))}>Order replacement plates</button> : null}
      {others}
    </OrderShell>;
  }

  const work = <div>
    {signOut}
    {notice}

    <section className="panel">
      <h2>Find orders</h2>
      <label className="field">{role === "installer" ? "Exact plate number or full order number" : "Plate, name, email, phone or order number"}<input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label>
      {staff ? <>
        <label className="field">Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="">All</option>{ORDER_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]} ({list.counts?.[value] || 0})</option>)}</select></label>
        <p><a className="btn-light" href={`/api/operations/export/?q=${encodeURIComponent(search)}&status=${status}`}>Download as CSV</a></p>
      </> : null}
      <div className="grid">{list.orders.map((item) => <button className="btn-light" key={item.id} aria-pressed={item.id === selected} onClick={() => { setSelected(item.id); setMessage(""); }}>{item.vehicle_registration} · {STATUS_LABELS[item.status]}</button>)}</div>
      {list.orders.length ? null : <p>{role === "installer" && search.length < 3 ? "Type the plate number to find the order." : "No matching orders."}</p>}
      {list.count > 25 ? <p><button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button> <button disabled={(page + 1) * 25 >= list.count} onClick={() => setPage(page + 1)}>Next</button></p> : null}
    </section>

    {order ? <section className="panel">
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

    {payment}
    {fitting}
    {order?.order_status_events?.length ? <section className="panel">
      <h3>Progress</h3>
      {order.order_status_events.map((event) => <p key={event.id}>{STATUS_LABELS[event.status]}{event.note ? `: ${event.note}` : ""}<br /><small>{when(event.created_at)}</small></p>)}
      {detail?.notes?.map((note) => <p key={note.id}>{note.note}<br /><small>{when(note.created_at)}</small></p>)}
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
    <ChangePassword />
  </div>;
  return mode === "customer" ? <main className="section"><h1>Orders</h1>{work}</main> : work;
}

function Geran({ order }: { order: Order }) {
  const url = `/api/operations/geran/?id=${order.id}`;
  if (!order.geran_type) return <p>{order.geran_deleted_at ? `Geran deleted on ${when(order.geran_deleted_at)}.` : "No geran yet."}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a private photo that must not pass through the image optimiser
  return <div>{order.geran_type === "application/pdf" ? null : <img className="geran" src={url} alt="Geran" />}<p><a href={url} target="_blank" rel="noreferrer">Open the geran {order.geran_type === "application/pdf" ? "PDF" : "full size"}</a></p></div>;
}

/** What still lies ahead, in the customer's words. */
const MILESTONES: [CanonicalOrderStatus, string][] = [
  ["admin_review", "We compare your details with your geran."],
  ["submitted_to_jpjeplate", "Within 1 working day of your payment and correct details."],
  ["arrived_workshop", "Usually 3 to 7 working days later. We email you to choose a time."],
  ["appointment_scheduled", "At our workshop in Permas Jaya."],
  ["installed", "Drive home with your new plates."]
];

/** Before signing in: check the car can use JPJePlate, then ask for an email. Returning customers go straight to the email. */
function Start({ returning }: { returning: boolean }) {
  const [screen, setScreen] = useState<"type" | "stop" | "email" | "back">(returning ? "back" : "type"), [type, setType] = useState("");
  if (screen === "stop") return <OrderShell title={NOT_YET}><NotYet back={() => { setType(""); setScreen("type"); }} /></OrderShell>;
  if (screen === "type") return <OrderShell title="Your car type" progress={{ step: 1, total: 6 }}>
    <CarType value={type} choose={(chosen) => { setType(chosen); setScreen(canUsePlate(chosen) ? "email" : "stop"); }} />
    <p style={{ marginTop: 28 }}>Already ordered? <button className="lk" onClick={() => setScreen("back")}>See my order</button></p>
  </OrderShell>;
  return <OrderShell title={screen === "back" ? "See your order" : "Your email"} progress={screen === "back" ? undefined : { step: 2, total: 6 }}>
    <EmailForm back={<button className="btn alt" type="button" onClick={() => setScreen("type")}>Back</button>} />
  </OrderShell>;
}

function EmailForm({ back, staff }: { back?: ReactNode; staff?: boolean }) {
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState("");
  if (sent) return <div className="stop"><p><b>Check your email</b></p><p>{message}</p><button className="btn alt" type="button" onClick={() => { setSent(""); setMessage(""); }}>Use another email</button></div>;
  return <form onSubmit={(event) => { const { email } = fields(event); setBusy(true); setMessage(""); void request<{ message: string }>("/api/auth/login/", { email, staff }).then((body) => { setMessage(body.message); setSent(String(email)); }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Please try again.")).finally(() => setBusy(false)); }}>
    <div className="f"><label className="l" htmlFor="order-email">Email address</label><input id="order-email" name="email" type="email" autoComplete="email" required aria-describedby="order-email-note" /><p className="h" id="order-email-note">We send you a link to sign in, and updates about your order. {staff ? "Then you enter your password." : "No password needed."}</p></div>
    <div className="row">{back}<button className="btn" disabled={busy}>Send my link</button></div>
    <p className="err" role="alert">{message}</p>
  </form>;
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
