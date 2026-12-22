import { useEffect, useState } from "react";
import { TIME_ZONE, type AppRole, type CanonicalOrderStatus, type Item } from "@/lib/domain";

/* Shared by the customer's order pages and the staff pages. */
export type Slot = { id: string; starts_at: string };
export type Order = {
  id: string; status: CanonicalOrderStatus; item: Item; package_price: number; vehicle_registration: string; vehicle_brand: string; owner_name: string; created_at: string; updated_at?: string; fitting_at?: string | null;
  owner_phone: string; email?: string; email_checked?: number; hidden?: boolean; customer_name?: string | null; registration_date?: string; owner_id_number?: string; geran_type?: string | null; geran_deleted_at?: string | null; recheck_fee_sen?: number | null; geran_due?: number; paid_at?: string | null;
  payments?: { id: string; kind: string; amount: number; status: string }[];
  invoices?: { id: string; invoice_number: string }[];
  appointments?: { id: string; scheduled_at: string; active: boolean }[];
  order_status_events?: { id: string; status: CanonicalOrderStatus; note: string | null; created_at: string }[];
};
export type Detail = {
  role: AppRole; order: Order; slots?: Slot[];
  notes?: { id: string; note: string; created_at: string }[];
  audit?: { id: string; action: string; created_at: string }[];
  notifications?: { id: string; event: string; status: string; attempts: number; last_error?: string; next_attempt_at: string }[];
};
export type List = { role: AppRole; name?: string | null; email?: string; guest?: boolean; orders: Order[]; count: number; counts?: Record<string, number>; slots?: Slot[]; open?: Order[]; fittings?: Order[]; month?: { orders: number; amount: number } };

const show = (options: Intl.DateTimeFormatOptions) => (value: string) => new Date(value).toLocaleString("en-MY", { timeZone: TIME_ZONE, ...options });
export const when = show({ weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
export const shortWhen = show({ weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const shortDate = show({ day: "numeric", month: "short" });
export const timeOf = show({ hour: "numeric", minute: "2-digit" });
export const dayOf = show({ weekday: "long", day: "numeric", month: "long" });
/** The start of an order's long number is enough to find it. */
export const orderNumber = (id: string) => id.slice(0, 8).toUpperCase();

export class SignedOut extends Error {}
/** Order pages ask as a customer even when staff are signed in, so staff can order and pay for their own car. */
export function client(view: "customer" | "staff") {
  async function send<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetch(path, { ...init, headers: { ...init.headers, "X-View": view } });
    const body = await response.json().catch(() => ({})) as T & { error?: string };
    if (response.status === 401) throw new SignedOut(body.error);
    if (!response.ok) throw new Error(body.error || "Please try again.");
    return body;
  }
  const request = <T,>(path: string, data?: unknown) => send<T>(path, data === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  return {
    request,
    act: <T,>(action: string, orderId: string | null, data: Record<string, unknown> = {}) => request<{ result: T }>("/api/operations/", { action, orderId, data }).then((body) => body.result),
    sendGeran: (orderId: string, file: Blob) => send(`/api/operations/geran/?id=${orderId}`, { method: "POST", headers: { "Content-Type": file.type }, body: file }),
    signOut: async (next: string) => { await request("/api/auth/logout/", {}); window.location.assign(next); }
  };
}

/** Runs one action at a time and keeps what to tell the person about it. */
export function useTask(reload: () => Promise<void>, out = false) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false), [signedOut, setSignedOut] = useState(out);
  /* A moving line at the top of every page while we wait for the server. */
  useEffect(() => { document.documentElement.classList.toggle("working", busy); return () => document.documentElement.classList.remove("working"); }, [busy]);
  const fail = (error: unknown) => {
    if (error instanceof SignedOut) return setSignedOut(true);
    setFailed(true); setMessage(error instanceof Error ? error.message : "Please try again.");
  };
  const clear = () => { setMessage(""); setFailed(false); };
  /** After they sign in on the same page. */
  const resume = () => { clear(); setSignedOut(false); };
  async function run(work: () => Promise<unknown>, done = "Saved.") {
    setBusy(true); clear();
    try { await work(); setMessage(done); await reload(); } catch (error) { fail(error); } finally { setBusy(false); }
  }
  return { busy, message, failed, signedOut, fail, clear, resume, run };
}
export type Run = ReturnType<typeof useTask>["run"];
