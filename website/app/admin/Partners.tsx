"use client";
import { client, shortDate, type Run } from "@/app/order/client";
import type { Application } from "@/lib/partners";

const { request } = client("staff");
const change = (id: string, action: "contacted" | "new" | "remove") => request("/api/operations/partners/", { id, action });

/** Workshops in other areas that applied on /partners/, ones to call first. */
export function Partners({ list, busy, run }: { list: Application[] | null; busy: boolean; run: Run }) {
  if (!list) return <p className="empty">The applications did not load. Please open this page again.</p>;
  const group = (title: string, items: Application[], empty: string) => <section className="group"><h2>{title} <i>{items.length}</i></h2>
    {items.length ? items.map((item) => <article className="panel partner" key={item.id}>
      <h3>{item.workshop}</h3>
      <p className="mute">{item.town}, {item.state} · Applied {shortDate(item.created_at)}{item.contacted_at ? ` · Contacted ${shortDate(item.contacted_at)}` : ""}</p>
      <dl><div><dt>Contact</dt><dd>{item.contact}</dd></div>
        <div><dt>Mobile</dt><dd><a href={`tel:+${item.phone}`}>{item.phone.replace(/^60/, "0")}</a></dd></div>
        <div><dt>Email</dt><dd><a href={`mailto:${item.email}`}>{item.email}</a></dd></div>
        <div><dt>SSM number</dt><dd>{item.ssm}</dd></div>
        <div><dt>On JPJ’s list</dt><dd>{item.on_jpj_list ? "Says yes" : "Not yet"}</dd></div>
        <div><dt>Cars a week</dt><dd>{item.weekly}</dd></div></dl>
      <div className="row">{item.contacted_at ? <button className="btn alt" disabled={busy} onClick={() => void run(() => change(item.id, "new"), "Moved back to new.")}>Move back to new</button>
        : <button className="btn" disabled={busy} onClick={() => void run(() => change(item.id, "contacted"), "Marked as contacted.")}>Mark as contacted</button>}
        <details className="fold"><summary>Delete</summary><div><button className="btn alt" disabled={busy} onClick={() => void run(() => change(item.id, "remove"), "Application deleted.")}>Delete this application</button></div></details></div>
    </article>) : <p className="empty">{empty}</p>}</section>;
  return <>
    {group("New", list.filter((item) => !item.contacted_at), "No new applications.")}
    {group("Contacted", list.filter((item) => item.contacted_at), "Nobody yet.")}
  </>;
}
