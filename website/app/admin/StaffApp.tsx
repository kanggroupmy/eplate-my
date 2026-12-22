"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChangePassword, StaffPassword } from "@/app/order/StaffPassword";
import { client, dayOf, orderNumber, shortDate, shortWhen, timeOf, useTask, when, type Detail, type List, type Order, type Run, type Slot } from "@/app/order/client";
import { EmailForm } from "@/app/order/EmailForm";
import { byDay, FittingPicker } from "@/app/order/FittingPicker";
import { Go, Loading } from "@/app/order/OrderShell";
import { longDate } from "@/app/order/VehicleOrderForm";
import { canTransition, formatMYR, itemTitle, itemWords, ORDER_STATUSES, RECHECK_FEE_MYR, STATUS_LABELS, statusLabel, type CanonicalOrderStatus } from "@/lib/domain";
import { malaysiaDate } from "@/lib/fitting";
import type { Application } from "@/lib/partners";
import { Partners } from "./Partners";

const { request, act, signOut } = client("staff");
const fields = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); return Object.fromEntries(new FormData(event.currentTarget)); };
const TABS = [["", "To do"], ["fittings", "Fittings"], ["orders", "All orders"], ["partners", "Partners"], ["settings", "Settings"]] as const;
const go = (query: string) => window.history.pushState(null, "", query || window.location.pathname);
const open = (order: Order) => go(`?order=${order.id}`);
const Pill = ({ order }: { order: Order }) => <span className={`pill ${order.status}`}>{statusLabel(order)}</span>;
/** We email reminders 1, 3 and 7 days after they pay. The owner agreed to refund after 30. */
const owed = (order: Order) => {
  const days = order.paid_at ? Math.floor((Date.now() - Date.parse(order.paid_at)) / 86400000) : 0;
  return days >= 30 ? `${days} days. Cancel and refund` : days >= 7 ? `${days} days. Call them` : `Paid ${shortDate(order.paid_at || order.created_at)}`;
};
const words = (code: string) => code.replaceAll("_", " ").replace(/\bgeran\b/, "VOC (Geran)");
/** Named only when it is not the usual full set. */
const extra = (order: Order) => order.item === "set" ? "" : itemTitle(order.item);
const phoneLink = (phone: string) => <a href={`tel:+${phone}`}>{phone.replace(/^60/, "0")}</a>;

/** The order screens for staff and installers. The address holds the open tab or order, so the Back button works. */
export function StaffApp({ mode }: { mode: "admin" | "installer" }) {
  const query = useSearchParams();
  const selected = query.get("order") || "", tab = query.get("tab") || "";
  const [list, setList] = useState<List | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [partners, setPartners] = useState<Application[] | null>(null);
  const [page, setPage] = useState(0), [search, setSearch] = useState(""), [status, setStatus] = useState("");

  const fetchAll = useCallback(async () => {
    const filter = `q=${encodeURIComponent(search)}&status=${status}`;
    const opening = selected ? request<Detail>(`/api/operations/?id=${selected}`) : null;
    opening?.catch(() => setDetail(null)); // reported below, after the list
    const next = await request<List>(`/api/operations/?${filter}&page=${page}`);
    setList(next);
    // Partner applications must never keep the orders from showing.
    if (next.role === "admin") void request<{ applications: Application[] }>("/api/operations/partners/").then((body) => setPartners(body.applications), () => setPartners(null));
    setDetail(await opening);
  }, [search, status, page, selected]);
  const { busy, message, failed, signedOut, fail, clear, run } = useTask(fetchAll);
  const load = useCallback(() => fetchAll().catch(fail),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fail` only sets state
    [fetchAll]);
  /* Wait for a pause in typing before searching. */
  useEffect(() => { const timer = window.setTimeout(() => void load(), search ? 250 : 0); return () => window.clearTimeout(timer); }, [load, search]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new screen starts at the top without the last message
  useEffect(() => { window.scrollTo(0, 0); clear(); }, [selected, tab]);

  const leave = () => void run(() => signOut("/admin/"), "Signed out.");
  const title = mode === "installer" ? "Installation" : "Orders";
  if (signedOut) return <div className="gate step"><h1>{title}</h1><EmailForm staff /></div>;
  if (!list) return failed ? <div className="gate"><h1>{title}</h1><p className="notice failed" role="alert">{message}</p><button className="btn" onClick={() => { clear(); void load(); }}>Try again</button></div> : <Loading />;
  const { role } = list, staff = role === "admin" || role === "operator";
  if (role === "customer") return <div className="gate"><h1>{title}</h1><StaffPassword signOut={leave} done={() => { clear(); void load(); }} /></div>;
  if (mode === "admin" && !staff) return <p className="notice">Your account does not have access to this page.</p>;

  const notice = <p role="status" aria-live="polite" className={message ? `notice toast${failed ? " failed" : ""}` : undefined}>{message}</p>;
  const order = selected && detail?.order.id === selected ? detail.order : undefined;
  if (selected) return <>
    <p><button className="lk" onClick={() => go("")}>← All work</button></p>
    {notice}
    {order && detail ? <OrderView key={`${order.id} ${order.status}`} detail={detail} order={order} role={role} busy={busy} run={run} /> : message ? null : <Loading />}
  </>;

  const find = <label className="field search"><span className="sr">{staff ? "Plate, name, email, phone or order number" : "Exact plate number or order number"}</span><input type="search" value={search} placeholder={staff ? "Plate, name, phone, email or order number" : "Exact plate number"} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label>;
  if (!staff) return <><h1>{title}</h1>{notice}{find}<Rows orders={list.orders} empty={search.length < 3 ? "Type the plate number to find the order." : "No matching orders."} /><p><button className="lk" onClick={leave}>Sign out</button></p></>;

  const today = malaysiaDate(Date.now()), fittings = list.fittings || [], waiting = list.open || [];
  const due = fittings.filter((item) => malaysiaDate(Date.parse(item.fitting_at!)) <= today && item.status === "appointment_scheduled");
  const only = (...statuses: CanonicalOrderStatus[]) => waiting.filter((item) => statuses.includes(item.status));
  const check = only("admin_review"), plates = only("submitted_to_jpjeplate", "in_production"), gerans = waiting.filter((item) => item.geran_due), customers = only("details_needed", "arrived_workshop").filter((item) => !item.geran_due);
  const waitingIn: Record<string, number | undefined> = { "": check.length + due.length, partners: partners?.filter((item) => !item.contacted_at).length };
  return <>
    <div className="top"><h1>{title}</h1>{list.month ? <p className="mute">This month: <b>{list.month.orders} paid {list.month.orders === 1 ? "order" : "orders"}</b>, {formatMYR(list.month.amount)}</p> : null}</div>
    <nav className="tabs" aria-label="Staff pages">{TABS.filter(([key]) => key !== "partners" || role === "admin").map(([key, label]) => <button key={key} aria-current={tab === key ? "page" : undefined} onClick={() => go(key ? `?tab=${key}` : "")}>{label}{waitingIn[key] ? <i>{waitingIn[key]}</i> : null}</button>)}</nav>
    {notice}

    {tab === "" ? <>
      <Group title="Fit today" hint="Open the order and mark it fitted when the car is done." orders={due} right={(item) => malaysiaDate(Date.parse(item.fitting_at!)) < today ? `${shortWhen(item.fitting_at!)}, not marked yet` : timeOf(item.fitting_at!)} empty="No fittings left today." />
      <Group title="Check the VOC (Geran)" hint="Do this before you pay RM5 on the JPJePlate portal." orders={check} right={(item) => `Since ${shortWhen(item.updated_at!)}`} empty="Nothing to check." />
      <Group title="Paid, VOC (Geran) not sent yet" hint="We email a reminder after 1, 3 and 7 days. Then call them. After 30 days, cancel the order and refund them." orders={gerans} right={owed} empty="Everyone has sent theirs." />
      <Group title="Waiting for parts" hint="When the plates or sticker arrive, open the order so the customer can choose a time." orders={plates} right={(item) => `Since ${shortDate(item.updated_at!)}`} empty="Nothing on order." />
      <Group title="Waiting for the customer" orders={customers} right={(item) => STATUS_LABELS[item.status]} empty="Nobody to chase." />
    </> : null}

    {tab === "fittings" ? <Fittings fittings={fittings} slots={list.slots || []} busy={busy} run={run} /> : null}

    {tab === "orders" ? <>
      <div className="filters">{find}
        <label className="field"><span className="sr">Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="">Every status</option>{ORDER_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]} ({list.counts?.[value] || 0})</option>)}</select></label>
        <a className="btn alt" href={`/api/operations/export/?q=${encodeURIComponent(search)}&status=${status}`}>Download for Excel</a></div>
      {list.orders.length ? <table className="orders"><thead><tr><th>Plate</th><th>Item</th><th>Owner</th><th>Car</th><th>Status</th><th>Fitting</th><th>Ordered</th></tr></thead>
        <tbody>{list.orders.map((item) => <tr key={item.id} onClick={() => open(item)}><td><button className="lk" onClick={(event) => { event.stopPropagation(); open(item); }}>{item.vehicle_registration}</button></td><td>{item.item === "set" ? "New set" : itemTitle(item.item)}</td><td>{item.owner_name}</td><td>{item.vehicle_brand}</td><td><Pill order={item} /></td><td>{item.fitting_at ? shortWhen(item.fitting_at) : ""}</td><td>{shortDate(item.created_at)}</td></tr>)}</tbody></table> : <p className="empty">No matching orders.</p>}
      {list.count > 25 ? <div className="row pages"><button className="btn alt" disabled={!page} onClick={() => setPage(page - 1)}>Newer</button><span>{page * 25 + 1} to {Math.min(list.count, page * 25 + 25)} of {list.count}</span><button className="btn alt" disabled={(page + 1) * 25 >= list.count} onClick={() => setPage(page + 1)}>Older</button></div> : null}
    </> : null}

    {tab === "partners" && role === "admin" ? <Partners list={partners} busy={busy} run={run} /> : null}

    {tab === "settings" ? <>
      <AddTime busy={busy} run={run} />
      <ChangePassword />
      <p><button className="btn alt" disabled={busy} onClick={leave}>Sign out</button></p>
    </> : null}
  </>;
}

function Rows({ orders, right, empty }: { orders: Order[]; right?: (order: Order) => ReactNode; empty: string }) {
  if (!orders.length) return <p className="empty">{empty}</p>;
  return <ul className="rows">{orders.map((order) => <li key={order.id}><button onClick={() => open(order)}><b>{order.vehicle_registration}</b><span>{[extra(order), order.owner_name || order.customer_name, order.vehicle_brand].filter(Boolean).join(" · ")}</span><small>{right ? right(order) : statusLabel(order)}</small></button></li>)}</ul>;
}
const Group = ({ title, hint, orders, right, empty }: { title: string; hint?: string; orders: Order[]; right: (order: Order) => ReactNode; empty: string }) =>
  <section className="group"><h2>{title} <i>{orders.length}</i></h2>{hint && orders.length ? <p className="mute">{hint}</p> : null}<Rows orders={orders} right={right} empty={empty} /></section>;

/** Every day with a booking or a free time, with the cars to fit in order. */
function Fittings({ fittings, slots, busy, run }: { fittings: Order[]; slots: Slot[]; busy: boolean; run: Run }) {
  const booked = new Map(byDay(fittings, (order) => order.fitting_at!)), free = new Map(byDay(slots, (slot) => slot.starts_at)), today = malaysiaDate(Date.now());
  const days = [...new Set([today, ...booked.keys(), ...free.keys()])].sort();
  return <>{days.map((day) => {
    const cars = booked.get(day) || [], times = free.get(day) || [], name = dayOf(`${day}T00:00:00+08:00`);
    return <section className="day" key={day}>
      <header><h2>{day === today ? "Today, " : ""}{name}</h2><p className="mute">{cars.length} booked, {times.length} free</p></header>
      {cars.length ? <ul className="rows">{cars.map((order) => <li key={order.id}><button onClick={() => open(order)}><b>{timeOf(order.fitting_at!)}</b><span>{[order.vehicle_registration, extra(order), order.vehicle_brand, order.owner_name].filter(Boolean).join(" · ")}</span><small>{order.status === "installed" ? "Fitted" : ""}</small></button></li>)}</ul> : null}
      {times.length ? <details><summary>Free times</summary><div>
        <p className="mute">Close a time or the whole day if you are away. Fittings already booked stay booked.</p>
        <div className="times">{times.map((slot) => <button key={slot.id} disabled={busy} aria-label={`Close ${timeOf(slot.starts_at)}`} onClick={() => void run(() => act("slot", null, { slot_id: slot.id }), `${shortWhen(slot.starts_at)} closed.`)}>{timeOf(slot.starts_at)} <span aria-hidden="true">×</span></button>)}</div>
        <button className="btn alt" disabled={busy} onClick={() => void run(() => act("close_day", null, { date: day }), `${name} closed.`)}>Close the whole day</button></div></details> : null}
    </section>;
  })}</>;
}

const AddTime = ({ busy, run }: { busy: boolean; run: Run }) => <section className="panel"><h2>Fitting times</h2>
  <p>Your usual times open by themselves for the next 3 weeks: Monday to Friday 9 am to 5 pm, Saturday 9 am to 12 noon, one car every 30 minutes. Close days or times under Fittings. Add or reopen one here.</p>
  <form onSubmit={(event) => { const data = fields(event); void run(() => act("slot", null, { starts_at: `${data.starts_at}:00+08:00`, capacity: Number(data.capacity) }), "Time added."); }}>
    <div className="grid"><label className="field">Date and time<input type="datetime-local" name="starts_at" required /></label>
      <label className="field">How many cars<input type="number" name="capacity" min={1} max={20} defaultValue={1} required /></label></div>
    <button className="btn" disabled={busy}>Add time</button>
  </form></section>;

/** One detail to compare with the geran or copy into the portal. */
function Fact({ label, value, copy, tick, due }: { label: string; value?: string; copy?: string; tick?: boolean; due?: number }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 1500); return () => window.clearTimeout(timer); }, [copied]);
  return <div className="fact">
    {tick ? <input type="checkbox" required aria-label={`${label} matches the VOC (Geran)`} /> : null}
    <p><small>{label}</small>{value || (due ? "Not sent yet" : "Deleted")}</p>
    {value ? <button type="button" className="copy" aria-label={`Copy ${label}`} onClick={() => void navigator.clipboard.writeText(copy || value).then(() => setCopied(true))}>{copied ? "Copied" : "Copy"}</button> : null}
  </div>;
}

function Geran({ order }: { order: Order }) {
  const url = `/api/operations/geran/?id=${order.id}`;
  if (!order.geran_type) return <p className="empty">{order.geran_deleted_at ? `VOC (Geran) deleted on ${when(order.geran_deleted_at)}.` : "No VOC (Geran) yet."}</p>;
  if (order.geran_type === "application/pdf") return <p className="empty"><a href={url} target="_blank" rel="noreferrer">Open the VOC (Geran) PDF</a></p>;
  // eslint-disable-next-line @next/next/no-img-element -- a private photo that must not pass through the image optimiser
  return <a className="paper" href={url} target="_blank" rel="noreferrer"><img src={url} alt="VOC (Geran)" /><span>Open full size</span></a>;
}

function OrderView({ detail, order, role, busy, run }: { detail: Detail; order: Order; role: Detail["role"]; busy: boolean; run: Run }) {
  const staff = role !== "installer", can = (to: CanonicalOrderStatus) => canTransition(order.status, to, role);
  const checking = staff && order.status === "admin_review", booked = order.appointments?.find((item) => item.active);
  const move = (status: CanonicalOrderStatus, data: Record<string, unknown> = {}, done?: string) => void run(() => act("transition", order.id, { ...data, status }), done);
  const { noun, reach } = itemWords(order.item), waiting = <p>When the {noun} {reach} the workshop, tell the customer to choose a time.</p>;
  const unpaid = order.payments?.some((payment) => payment.status !== "verified");

  const askFix = staff && can("details_needed") ? <details className="fold"><summary>Something is wrong</summary><form onSubmit={(event) => move("details_needed", fields(event), "We have emailed the customer.")}>
    <label className="field">What must the customer fix?<textarea name="note" placeholder="The IC number does not match your VOC (Geran)." required minLength={3} maxLength={2000} /></label>
    <label className="tick"><input type="checkbox" name="recheck_fee" /> The RM5 check on the portal failed because of the customer’s details. Charge our {formatMYR(RECHECK_FEE_MYR)} recheck fee.</label>
    <button className="btn" disabled={busy}>Ask customer to fix details</button></form></details> : null;
  const step: Partial<Record<CanonicalOrderStatus, [string, ReactNode]>> = {
    draft: ["The customer has not finished", <p key="a">Nothing to do yet.</p>],
    payment_pending: ["Waiting for payment", <p key="a">The order moves on by itself when ToyyibPay confirms the payment.</p>],
    details_needed: order.geran_due ? ["Waiting for the VOC (Geran)", <div key="a"><p>They paid{order.paid_at ? ` on ${shortWhen(order.paid_at)}` : ""}, but have not sent their VOC (Geran). There is nothing to check or order yet.</p><p>We email a reminder after 1, 3 and 7 days. Then call them on {phoneLink(order.owner_phone)}. After 30 days, cancel the order and refund them.</p></div>] : ["Waiting for the customer", <p key="a">We emailed them what to fix.{order.recheck_fee_sen ? ` A ${formatMYR(order.recheck_fee_sen / 100)} recheck fee is due.` : ""}</p>],
    submitted_to_jpjeplate: [`Waiting for the ${noun}`, waiting],
    in_production: [`Waiting for the ${noun}`, waiting],
    arrived_workshop: ["Waiting for the customer to choose a time", <p key="a">We emailed them. You can also book for them.</p>],
    appointment_scheduled: [booked ? `Fitting ${shortWhen(booked.scheduled_at)}` : "Fitting", null],
    installed: ["Fitted", <p key="a">Nothing left to do. Upload the fitting proof in the JPJePlate portal if you have not yet.</p>],
    cancelled: ["Cancelled", <p key="a">Cancelling does not send money back. Refund a paid order separately and add a note.</p>]
  };
  const [title, about] = step[order.status] || ["", null];

  const facts = <>
    <Fact tick={checking} label="Plate number" value={order.vehicle_registration} />
    <Fact tick={checking} due={order.geran_due} label="Brand" value={order.vehicle_brand} />
    {staff ? <><Fact tick={checking} due={order.geran_due} label="Registration date" value={longDate(order.registration_date)} copy={order.registration_date?.split("-").reverse().join("/")} /></> : null}
    <Fact tick={checking} due={order.geran_due} label="Owner’s name" value={order.owner_name} />
    {staff ? <><Fact tick={checking} due={order.geran_due} label="IC or SSM number" value={order.owner_id_number} />
      {order.customer_name ? <div className="fact"><p><small>Customer</small>{order.customer_name}</p></div> : null}
      <div className="fact"><p><small>Mobile</small>{phoneLink(order.owner_phone)}</p></div>
      <div className="fact"><p><small>{order.email_checked ? "Email" : "Email (typed, not confirmed)"}</small><a href={`mailto:${order.email}`}>{order.email}</a></p></div></> : null}
  </>;

  return <>
    <div className="top"><h1>{order.vehicle_registration}</h1><Pill order={order} /><p className="mute">Order {orderNumber(order.id)}, {when(order.created_at)}</p></div>
    <p className="item"><b>{itemTitle(order.item)}</b>{order.item === "set" ? "" : ". Order and fit only this."}</p>
    {checking ? <form className="panel check" onSubmit={(event) => { event.preventDefault(); move("submitted_to_jpjeplate", { geran_matches: true }, "Submitted. We have emailed the customer."); }}>
      <h2>Check the VOC (Geran) before you pay RM5</h2><p>Tick each line that matches the VOC (Geran), copy the details into the JPJePlate portal, then press the button.</p>
      <div className="split"><Geran order={order} /><div>{facts}<Go busy={busy}>All match, submitted to JPJePlate</Go></div></div>
    </form> : null}
    {checking ? <div className="panel plain">{askFix}</div> : <div className="split">
      <section className="panel next"><h2>{title}</h2>{about}
        {staff && can("arrived_workshop") ? <button className="btn" disabled={busy} onClick={() => move("arrived_workshop", {}, "We have emailed the customer to choose a time.")}>{noun[0].toUpperCase()}{noun.slice(1)} arrived</button> : null}
        {staff && can("in_production") ? <p style={{ marginTop: 14 }}><button className="lk" disabled={busy} onClick={() => move("in_production")}>Mark as being made</button></p> : null}
        {staff && order.geran_due ? <button className="btn alt" disabled={busy} onClick={() => void run(() => act("remind", order.id), "We have emailed the upload link.")}>Email the upload link now</button> : null}
        {staff && order.status === "details_needed" && !order.geran_due ? <button className="btn alt" disabled={busy} onClick={() => move("admin_review", {}, "Back to checking.")}>{order.recheck_fee_sen ? "Waive the fee and check again" : "Check again without waiting"}</button> : null}
        {order.status === "appointment_scheduled" ? <form onSubmit={(event) => { const data = fields(event); void run(async () => { await act("fitted", order.id, { ...data, matched: data.matched === "on" }); if (!staff) go(""); }, "Marked as fitted."); }}>
          <label className="tick"><input type="checkbox" name="matched" required /> I matched the customer and car to this order.</label>
          <label className="field">Note, if any (the customer can see this)<textarea name="note" maxLength={2000} /></label>
          <button className="btn" disabled={busy}>Mark as fitted</button></form> : null}
        {staff && ["arrived_workshop", "appointment_scheduled"].includes(order.status) ? <details className="fold"><summary>{booked ? "Change the time" : "Book a time for them"}</summary><div><FittingPicker slots={detail.slots || []} busy={busy} verb={booked ? "Change to" : "Book"} book={(slot) => void run(() => act("book", order.id, { slot_id: slot.id }), "Fitting booked. We have emailed the customer.")} /></div></details> : null}
        {askFix}
      </section>
      <section className="panel"><h2>Details</h2>{facts}</section>
    </div>}
    {staff ? <>
      <div className="split">
        <section className="panel"><h2>Payment</h2>
          {order.payments?.length ? order.payments.map((payment) => <p key={payment.id}>{payment.kind === "recheck" ? "Recheck fee " : ""}<b>{formatMYR(payment.amount)}</b> · {payment.status === "verified" ? "Paid" : "Not paid yet"}</p>) : <p>Not started.</p>}
          {order.invoices?.map((invoice) => <p key={invoice.id}><a href={`/api/operations/invoice/?id=${invoice.id}`}>Download receipt</a></p>)}
          {unpaid ? <button className="btn alt" disabled={busy} onClick={() => void run(() => request("/api/payments/reconcile/", { orderId: order.id }), "Checked with ToyyibPay.")}>Check with ToyyibPay</button> : null}
          {role === "admin" && (order.status === "payment_pending" || order.recheck_fee_sen) ? <details className="fold"><summary>Paid, but not showing here?</summary><form onSubmit={(event) => { const { billCode } = fields(event); void run(() => request("/api/payments/reconcile/", { orderId: order.id, billCode })); }}><label className="field">Bill code from ToyyibPay<input name="billCode" required pattern="[a-zA-Z0-9]{4,64}" /></label><button className="btn alt" disabled={busy}>Check this bill</button></form></details> : null}
        </section>
        <section className="panel"><h2>Notes</h2>
          {detail.notes?.map((note) => <p key={note.id}>{note.note}<br /><small className="mute">{when(note.created_at)}</small></p>)}
          <form onSubmit={(event) => { const form = event.currentTarget, data = fields(event); void run(async () => { await act("note", order.id, { ...data, customer_visible: data.customer_visible === "on" }); form.reset(); }, "Note added."); }}>
            <label className="field"><span className="sr">Note</span><textarea name="note" required maxLength={2000} placeholder="Add a note" /></label>
            <label className="tick"><input name="customer_visible" type="checkbox" /> The customer can see this</label>
            <button className="btn alt" disabled={busy}>Add note</button></form>
        </section>
      </div>
      <section className="panel plain">
        <details className="fold"><summary>Progress</summary><div><ol className="tl">{order.order_status_events?.map((event) => <li className="on" key={event.id}><b>{STATUS_LABELS[event.status]}</b>{event.note ? <>{event.note}<br /></> : null}{when(event.created_at)}</li>)}</ol></div></details>
        {checking ? null : <details className="fold"><summary>VOC (Geran)</summary><div><Geran order={order} /></div></details>}
        <details className="fold"><summary>Emails sent</summary><div>{detail.notifications?.length ? detail.notifications.map((item) => <p key={item.id}>{words(item.event)} · {item.status === "pending" && Date.parse(item.next_attempt_at) > Date.now() ? `planned for ${shortWhen(item.next_attempt_at)}` : item.status}{item.last_error ? ` · ${item.last_error}` : ""}</p>) : <p>None yet.</p>}</div></details>
        <details className="fold"><summary>Activity</summary><div>{detail.audit?.map((item) => <p key={item.id}>{words(item.action)} · {when(item.created_at)}</p>)}</div></details>
        {can("cancelled") ? <details className="fold"><summary>Cancel this order</summary><div><p>This cannot be undone, and it does not send money back.</p><button className="btn alt" disabled={busy} onClick={() => move("cancelled", {}, "Order cancelled.")}>Cancel order {order.vehicle_registration}</button></div></details> : null}
        {role === "admin" ? <details className="fold"><summary>Correct a mistake</summary><form onSubmit={(event) => { const data = fields(event); void run(() => act("transition", order.id, { ...data, correction: true })); }}>
          <label className="field">Set status to<select name="status" defaultValue={order.status}>{ORDER_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}</select></label>
          <label className="field">Reason (the customer can see this)<textarea name="note" required minLength={10} maxLength={2000} /></label>
          <button className="btn alt" disabled={busy}>Correct status</button></form></details> : null}
      </section>
    </> : null}
  </>;
}
