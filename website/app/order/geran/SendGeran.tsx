"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { setPlateNumber } from "@/components/plate/number";
import { site } from "@/data/site";
import { itemWords, type Item } from "@/lib/domain";
import { Loading, OrderShell } from "../OrderShell";
import { VehicleOrderForm } from "../VehicleOrderForm";

type Owed = { due: boolean; plate: string; item: Item; price: number };

/** Opened from the emailed upload link, on any phone, without signing in. The link's code is after the #, so it stays out of server logs. */
export function SendGeran({ id }: { id: string }) {
  const [owed, setOwed] = useState<Owed | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  async function call<T>(init: RequestInit = {}): Promise<T> {
    const response = await fetch(`/api/geran/?id=${encodeURIComponent(id)}`, { ...init, headers: { "X-Geran-Link": window.location.hash.slice(1) } });
    const body = await response.json().catch(() => ({})) as T & { error?: string };
    if (!response.ok) throw new Error(body.error || "Please try again.");
    return body;
  }
  const say = (problem: unknown) => setError(problem instanceof Error ? problem.message : "Please try again.");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the link opens
  useEffect(() => { call<Owed>().then((found) => { setOwed(found); setPlateNumber(found.plate); }).catch(say); }, []);
  async function send(details: Record<string, unknown>, geran: Blob | null) {
    if (!geran) return;
    const form = new FormData();
    form.set("details", JSON.stringify(details)); form.set("geran", geran);
    setBusy(true); setError("");
    try { await call({ method: "POST", body: form }); setSent(true); } catch (problem) { say(problem); } finally { setBusy(false); }
  }
  if (!owed) return <OrderShell title={error ? "We can’t open this link" : "Upload your VOC (Geran)"}>{error ? <><p className="notice failed" role="alert">{error}</p><p>Enter your plate number to get a new link, or call us on <a href={`tel:${site.phone}`}>{site.phoneDisplay}</a>.</p><Link className="btn" href="/check/">Check my order</Link></> : <Loading />}</OrderShell>;
  if (sent || !owed.due) return <OrderShell title={sent ? "Thank you. We have your VOC (Geran)" : "We already have your VOC (Geran)"} item={owed.item} price={owed.price}>
    <p className="lead">We compare it with your details, then order your {itemWords(owed.item).noun} within 1 working day. We email you at each step.</p><Link className="btn alt" href="/check/">Check my order</Link></OrderShell>;
  return <VehicleOrderForm paid title="Upload your VOC (Geran) to start your order" last="Check and send" button="Send my VOC (Geran)" busy={busy} save={(details, geran) => void send(details, geran)}
    order={{ id, vehicle_registration: owed.plate, vehicle_brand: "", owner_name: "", owner_phone: "", hidden: true, item: owed.item, package_price: owed.price }}
    after={error ? <p className="notice failed" role="alert">{error}</p> : null} />;
}
