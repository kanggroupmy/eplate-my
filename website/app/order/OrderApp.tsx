"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { setPlateNumber } from "@/components/plate/number";
import { site } from "@/data/site";
import { canTransition, EDITABLE, formatMYR, itemTitle, itemWords, ORDER_STATUSES, STATUS_LABELS, statusLabel, type CanonicalOrderStatus, type Item } from "@/lib/domain";
import { canUsePlate, CarType, NOT_YET, NotYet } from "./CarType";
import { client, orderNumber, shortDate, timeOf, dayOf, useTask, when, type Detail, type List, type Order } from "./client";
import { Contact } from "./Contact";
import { EmailForm, NameField } from "./EmailForm";
import { PlateCheck } from "./PlateCheck";
import { ItemPicker } from "./ItemPicker";
import { FittingPicker } from "./FittingPicker";
import { Go, Hello, Loading, OpeningPay, OrderShell, Summary } from "./OrderShell";
import { VehicleOrderForm } from "./VehicleOrderForm";

const { request, act, sendGeran, signOut } = client("customer");

/** What each stage means for the customer: a title, then what happens next. */
function stage({ status, item }: Order): [string, string] {
  const { noun, are, they, reach } = itemWords(item);
  /* How long replacements take is not known yet, so only new sets give a time. */
  const soon = (days: string) => item === "set" ? `They usually reach our workshop ${days}. We’ll email you to choose a fitting time.` : `We’ll email you to choose a fitting time when ${they} ${reach} our workshop.`;
  const stages: Partial<Record<CanonicalOrderStatus, [string, string]>> = {
  admin_review: ["Paid. We’re checking your details", `You don’t need to do anything. We compare your details with your VOC (Geran), then order your ${noun} within 1 working day.`],
  submitted_to_jpjeplate: [`Your ${noun} ${are} ordered`, soon("in 3 to 7 working days")],
  in_production: [`Your ${noun} ${are} being made`, soon("3 to 7 working days after we order")],
  arrived_workshop: ["Choose your fitting time", `Your ${noun} ${are} at our workshop, ready for your car.`],
  appointment_scheduled: ["Your fitting is booked", ""],
  installed: [`Your ${noun} ${are} fitted`, "Thank you for ordering with us. Your receipt is below."],
  cancelled: ["Order cancelled", ""]
  };
  return stages[status] || [STATUS_LABELS[status], ""];
}
/** The five things that happen to every order, and the status that means each is done. */
const track = (noun: string): [CanonicalOrderStatus, string][] => [["admin_review", "Paid"], ["submitted_to_jpjeplate", `Details checked, ${noun} ordered`], ["arrived_workshop", `${noun[0].toUpperCase()}${noun.slice(1)} at our workshop`], ["appointment_scheduled", "Fitting time booked"], ["installed", `${noun[0].toUpperCase()}${noun.slice(1)} fitted`]];

function Track({ order }: { order: Order }) {
  const TRACK = track(itemWords(order.item).noun), reached = ORDER_STATUSES.indexOf(order.status), next = TRACK.findIndex(([status]) => ORDER_STATUSES.indexOf(status) > reached);
  return <ol className="tl" aria-label="Progress">{TRACK.map(([status, label], index) => {
    const done = next < 0 || index < next, at = order.order_status_events?.filter((event) => event.status === status).at(-1)?.created_at;
    return <li className={done ? "on" : index === next ? "now" : undefined} key={status} aria-current={index === next ? "step" : undefined}><b>{label}</b>{done ? at && shortDate(at) : index === next ? "Next" : ""}</li>;
  })}</ol>;
}

/** `known` is false when this browser has never signed in, so there is nothing to look up first. */
export function OrderApp(props: { initialId?: string; returning?: boolean; duitnowQr?: boolean; known?: boolean }) {
  const [name, setName] = useState<string | null>();
  return <Hello.Provider value={name}><Orders {...props} name={name} setName={setName} /></Hello.Provider>;
}

function Orders({ name, setName, initialId = "", returning = false, duitnowQr = false, known = true }: { initialId?: string; returning?: boolean; duitnowQr?: boolean; known?: boolean; name?: string | null; setName: (name?: string | null) => void }) {
  const [naming, setNaming] = useState(false);
  const [list, setList] = useState<List | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selected, setSelected] = useState(initialId);
  /* What a new order starts with: "" asks which part to replace. */
  const [choice, setChoice] = useState<Item | "">("set");
  const [another, setAnother] = useState(false), [visit, setVisit] = useState(0);
  const start = (item: Item | "") => { setChoice(item); setAnother(true); setSelected(""); clear(); setPlateNumber(""); };
  const [changing, setChanging] = useState(false);
  const [returned, setReturned] = useState("");
  /* From Pay until ToyyibPay opens. It stays up while their page loads, so nobody presses Pay again. */
  const [opening, setOpening] = useState<{ doing: string; url: string } | null>(null);
  const doing = (text: string) => setOpening({ doing: text, url: "" });
  async function pay(orderId: string) {
    doing("Making your secure payment page…");
    const { checkoutUrl: url } = await request<{ checkoutUrl: string }>("/api/payments/", { orderId });
    setOpening({ doing: "Waiting for ToyyibPay’s page…", url });
    window.location.assign(url);
    await new Promise(() => {});
  }
  const toPay = (work: () => Promise<unknown>, done: string) => void run(async () => { try { await work(); } finally { setOpening(null); } }, done);
  /* Coming back with the browser's Back button shows the page as it was left, still waiting. */
  useEffect(() => { const back = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); }; window.addEventListener("pageshow", back); return () => window.removeEventListener("pageshow", back); }, []);

  const fetchAll = useCallback(async () => {
    const opening = selected ? request<Detail>(`/api/operations/?id=${selected}`) : null;
    opening?.catch(() => setDetail(null)); // reported below, after the list
    const orders = await request<List>("/api/operations/");
    setList(orders); setName(orders.name);
    const order = await opening;
    setDetail(order);
    if (order) setPlateNumber(order.order.vehicle_registration);
    else if (orders.orders[0] && !another) setSelected(orders.orders[0].id);
  }, [selected, another, setName]);
  const { busy, message, failed, signedOut, fail, clear, resume, run } = useTask(fetchAll, !known);
  const load = useCallback(() => fetchAll().catch(fail),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `fail` only sets state
    [fetchAll]);
  useEffect(() => { if (!signedOut) void load(); }, [load, visit, signedOut]);
  useEffect(() => { setReturned(new URLSearchParams(window.location.search).get("status_id") || ""); }, []);
  /* ToyyibPay tells our server about a payment moments after it sends the customer back, so keep looking for a while. */
  const confirming = returned === "1" && detail?.order.id === initialId && detail.order.status === "payment_pending";
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [confirming, load]);

  if (signedOut) return <Start returning={returning} begin={(item, email, given) => { setChoice(item || "set"); setAnother(true); setSelected(""); setList({ role: "customer", email, name: given, guest: true, orders: [], count: 0 }); setName(given); setVisit(visit + 1); resume(); }} />;
  /* Never show an empty form when we could not load: they would fill it in for nothing. */
  if (failed && (!list || (selected && !detail))) return <OrderShell title={list ? "We can’t open this order" : "Something went wrong"}>
    <p className="notice failed" role="alert">{message}</p>
    <p>{list ? "It may belong to another email address. Sign out, then use the email you ordered with." : `Nothing is lost. Try again in a minute, or call us on ${site.phoneDisplay}.`}</p>
    <div className="row act"><button className="btn" disabled={busy} onClick={() => { clear(); if (list) setSelected(""); else void load(); }}>{list ? "See my orders" : "Try again"}</button>{list ? <button className="btn alt" disabled={busy} onClick={() => void run(() => signOut("/order/?account=1"), "Signed out.")}>Sign out</button> : null}</div>
  </OrderShell>;
  if (!list || (selected && !detail)) return <OrderShell title="Your order"><Loading /></OrderShell>;

  const order = detail?.order;
  const editing = order && EDITABLE.includes(order.status) ? order : undefined;
  const reason = order?.order_status_events?.filter((event) => event.status === "details_needed").at(-1)?.note;
  const booked = order?.appointments?.find((appointment) => appointment.active);

  /* One button takes the customer from their details to ToyyibPay, or sends corrected details back for checking. */
  const submit = (data: Record<string, unknown>, geran: Blob | null) => toPay(async () => {
    const paying = editing?.status !== "details_needed" || editing.recheck_fee_sen;
    if (paying) doing("Saving your details…");
    const saved = await act<{ id: string }>("draft", editing?.id || null, data);
    if (geran) { if (paying) doing("Uploading your VOC (Geran)…"); await sendGeran(saved.id, geran); }
    if (paying) doing("Making your secure payment page…");
    setSelected(saved.id);
    if (editing?.recheck_fee_sen) return pay(saved.id);
    if (editing?.status === "details_needed") return act("transition", saved.id, { status: "admin_review" });
    if (editing?.status !== "payment_pending") await act("transition", saved.id, { status: "payment_pending" });
    await pay(saved.id);
  }, editing?.status === "details_needed" && !editing.recheck_fee_sen ? (editing.geran_due ? "Thank you. We have your VOC (Geran)." : "Thank you. We will check your details again.") : "Opening ToyyibPay…");

  const notice = <p role="status" aria-live="polite" className={message ? `notice${failed ? " failed" : ""}` : undefined}>{message}</p>;
  const cancel = (id: string) => <p style={{ marginTop: 24 }}><button className="lk" type="button" disabled={busy} onClick={() => void run(() => act("transition", id, { status: "cancelled" }), "Order cancelled.")}>Cancel this order</button></p>;
  const rename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = { name: new FormData(event.currentTarget).get("name") };
    void run(async () => { await act("name", null, data); setNaming(false); }, "Name saved.");
  };
  const contact = list.email ? <Contact email={list.email} busy={busy} save={list.guest ? (email) => run(() => act("email", null, { email }), "Email saved.") : undefined} /> : null;
  const others = <nav className="mine" aria-label="Your orders">
    {list.count > 1 || (list.count && !selected) ? <><h2>Your orders</h2>{list.orders.map((item) => <button key={item.id} aria-pressed={item.id === selected} onClick={() => { setAnother(false); setChanging(false); setSelected(item.id); clear(); }}><b>{item.vehicle_registration}</b><span>{item.item === "set" ? "" : `${itemTitle(item.item)}. `}{statusLabel(item)}</span></button>)}</> : null}
    <p>{selected ? <button className="lk" onClick={() => start("set")}>Order for another car</button> : null}
      {order?.status === "installed" || (!order && choice !== "set") ? null : <button className="lk" onClick={() => start("")}>Replace a plate or sticker</button>}
      <button className="lk" onClick={() => setNaming(!naming)} aria-expanded={naming}>{name ? "Change your name" : "Add your name"}</button>
      <button className="lk" disabled={busy} onClick={() => void run(() => signOut("/order/?account=1"), "Signed out.")}>Sign out</button></p>
    {naming ? <form className="stop" onSubmit={rename}><NameField value={name || ""} /><Go busy={busy}>Save name</Go></form> : null}
  </nav>;

  const cover = opening ? <OpeningPay {...opening} /> : null;
  if (order?.status === "payment_pending" && !changing) return <OrderShell item={order.item} price={order.package_price} title={confirming ? "Confirming your payment" : "Ready to pay"}>
    {cover}{notice}
    {confirming ? <p className="stop">ToyyibPay says you have paid. This page updates by itself, usually within a minute. Please don’t pay again.</p> : returned === "3" ? <p className="notice failed"><b>Your payment did not go through.</b> You can try again.</p> : null}
    {contact}
    <Summary rows={[["Order", itemTitle(order.item)], ["Plate", order.vehicle_registration], ["Car", order.vehicle_brand], ["Owner", order.owner_name], ["IC or SSM", order.hidden ? "Hidden. Only the device that ordered shows it." : order.owner_id_number], ["VOC (Geran)", order.geran_type ? "Uploaded" : "Upload after you pay"], ["To pay", `RM${order.package_price}`]]} />
    {confirming ? null : <>
      <p>You pay on ToyyibPay’s secure page, by online banking{duitnowQr ? " or DuitNow QR" : ""}. If it is down for maintenance, your order stays saved. Come back here and pay later.</p>
      <div className="row act"><button className="btn alt" disabled={busy} onClick={() => { clear(); setChanging(true); }}>Change details</button><button className="btn" disabled={busy} aria-busy={busy} onClick={() => toPay(() => pay(order.id), "Opening ToyyibPay…")}>Pay RM{order.package_price}</button></div>
      {cancel(order.id)}
    </>}
    {others}
  </OrderShell>;

  if (!order || editing) {
    const after = editing?.status === "details_needed", due = Boolean(editing?.geran_due), fixing = after && !due, fee = editing?.recheck_fee_sen ? formatMYR(editing.recheck_fee_sen / 100) : "";
    return <>{cover}<VehicleOrderForm key={editing?.id || `new ${choice}`} paid={after} title={due ? "Upload your VOC (Geran) to start your order" : undefined} order={editing} contact={contact} choice={!editing ? choice : editing.status === "draft" ? editing.item : undefined} busy={busy} save={submit} before={list.count ? 0 : 2} last={after && !fee ? "Check and send" : undefined}
      button={fee ? `Pay ${fee} and send` : due ? "Send my VOC (Geran)" : fixing ? "Send corrected details" : undefined}
      intro={due ? <><div className="stop"><p><b>You’ve paid, thank you.</b> We can order your {itemWords(editing!.item).noun} once we have your VOC (Geran).</p><p>No VOC (Geran) with you? We emailed you a link that works on any phone.</p></div>{contact}</> : fixing ? <div className="notice failed"><p><b>Please fix this:</b> {reason}</p>{fee ? <p>JPJ’s check failed because of these details. Our {fee} recheck fee covers another check and our time. This is our fee, not a JPJ charge.</p> : null}</div> : undefined}
      after={<>{notice}{editing && canTransition(editing.status, "cancelled", "customer") ? cancel(editing.id) : null}{others}</>} /></>;
  }

  const [title, next] = stage(order);
  const book = (slot: { id: string }) => void run(() => act("book", order.id, { slot_id: slot.id }), "Fitting booked. We have emailed you the time.");
  return <OrderShell title={title} item={order.item} price={order.package_price}>
    {notice}
    {next ? <p className="lead" style={{ margin: "0 0 26px" }}>{next}</p> : null}
    {order.status === "appointment_scheduled" && booked ? <div className="booked"><p>{dayOf(booked.scheduled_at)}</p><b>{timeOf(booked.scheduled_at)}</b><p>{site.workshop.name}<br />{site.workshop.address}</p><a className="btn wh" target="_blank" rel="noopener" href={site.workshop.mapUrl}>Open in Maps</a></div> : null}
    {order.status === "arrived_workshop" ? <><FittingPicker slots={detail?.slots || []} busy={busy} verb="Book" book={book} /><p className="small mute">At {site.workshop.address}. <a target="_blank" rel="noopener" href={site.workshop.mapUrl}>Open in Maps</a></p></> : null}
    {order.status === "appointment_scheduled" ? <details className="fold"><summary>Change the time</summary><div><FittingPicker slots={detail?.slots || []} busy={busy} verb="Change to" book={book} /></div></details> : null}
    {order.status === "cancelled" ? null : <Track order={order} />}
    {detail?.notes?.map((note) => <p className="stop" key={note.id}><b>Message from the workshop</b><br />{note.note}<br /><small className="mute">{when(note.created_at)}</small></p>)}
    <Summary rows={[["Order", itemTitle(order.item)], ["Plate", order.vehicle_registration], ["Car", order.vehicle_brand], ["Owner", order.owner_name], ["Order number", orderNumber(order.id)],
      ...(order.payments || []).map((payment) => [payment.kind === "recheck" ? "Recheck fee" : "Price", `${formatMYR(payment.amount)} · ${payment.status === "verified" ? "Paid" : "Not paid"}`])]} />
    {list.guest && !["installed", "cancelled"].includes(order.status) ? contact : null}
    <div className="row">
      {order.invoices?.map((invoice) => <a className="btn alt" key={invoice.id} href={`/api/operations/invoice/?id=${invoice.id}`}>Download receipt</a>)}
    </div>
    {order.status === "installed" ? <details className="fold"><summary>Replace a plate or sticker</summary><div><ItemPicker busy={busy} choose={(item) => void run(async () => setSelected((await act<{ id: string }>("replacement", order.id, { item })).id), "Add your VOC (Geran) to continue.")} /></div></details> : null}
    {others}
  </OrderShell>;
}

/** Before signing in: check the car can use JPJePlate, then ask where to send updates. Returning customers type their plate or email. */
function Start({ returning, begin }: { returning: boolean; begin: (item: Item | "", email: string, name: string) => void }) {
  const [screen, setScreen] = useState<"type" | "stop" | "item" | "email" | "back" | "address">(returning ? "back" : "type"), [type, setType] = useState(""), [item, setItem] = useState<Item | "">("");
  if (screen === "stop") return <OrderShell title={NOT_YET}><NotYet back={() => { setType(""); setScreen("type"); }} /></OrderShell>;
  if (screen === "type") return <OrderShell title="Your car type" progress={{ step: 1, total: 6 }}>
    <p className="stop already">Already ordered? <button className="lk" onClick={() => setScreen("back")}>Check my order</button></p>
    <CarType value={type} choose={(chosen) => { setType(chosen); setItem(""); setScreen(canUsePlate(chosen) ? "email" : "stop"); }} />
    <p style={{ marginTop: 28 }}>Already have JPJePlate? <button className="lk" onClick={() => setScreen("item")}>Replace a plate or sticker</button></p>
  </OrderShell>;
  if (screen === "item") return <OrderShell title="What do you need to replace?" progress={{ step: 1, total: 6 }} item={item || "set"}>
    <ItemPicker value={item} choose={(chosen) => { setItem(chosen); setScreen("email"); }} back={<button className="btn alt" type="button" onClick={() => { setItem(""); setScreen("type"); }}>Back</button>} />
  </OrderShell>;
  if (screen === "back" || screen === "address") return <OrderShell title="Check your order">
    {screen === "back" ? <PlateCheck email={() => setScreen("address")} back={returning ? null : <button className="btn alt" type="button" onClick={() => setScreen("type")}>Back</button>} />
      : <EmailForm back={<button className="btn alt" type="button" onClick={() => setScreen("back")}>Back</button>} />}
    {returning ? <p>Haven’t ordered yet? <button className="lk" onClick={() => setScreen("type")}>Order my plate</button></p> : null}
  </OrderShell>;
  return <OrderShell item={item || "set"} title="About you" progress={{ step: 2, total: 6 }}>
    <EmailForm begin={(email, name) => begin(item, email, name)} back={<button className="btn alt" type="button" onClick={() => setScreen(item ? "item" : "type")}>Back</button>} />
  </OrderShell>;
}
