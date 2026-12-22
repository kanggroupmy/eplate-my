"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { client } from "./client";

const { request } = client("customer");
export function EmailForm({ back, staff, askName }: { back?: ReactNode; staff?: boolean; askName?: boolean }) {
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget), email = String(data.get("email")), name = data.get("name") || undefined;
    setBusy(true); setMessage("");
    try { await request("/api/auth/login/", { email, staff, name }); setSent(email); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  if (sent) return <div className="stop" role="status"><h2>Check your email</h2><p style={{ marginTop: 14 }}>We sent a link to <b>{sent}</b>. Open it within 15 minutes, on this device if you can.</p><p className="small mute">Nothing there? Look in your spam folder, or try again.</p><button className="btn alt" type="button" onClick={() => setSent("")}>Use another email</button></div>;
  return <form onSubmit={(event) => void submit(event)}>
    {askName ? <NameField /> : null}
    <div className="f"><label className="l" htmlFor="order-email">Email address</label><input id="order-email" name="email" type="email" autoComplete="email" required aria-describedby="order-email-note" /><p className="h" id="order-email-note">{staff ? "We send you a link. Then you enter your password." : "We send you a link to sign in, and updates about your order. No password needed."}</p></div>
    <div className="row act">{back}<button className="btn" disabled={busy}>{busy ? "Sending…" : "Send my link"}</button></div>
    <p className="err" role="alert">{message}</p>
  </form>;
}

export const NameField = ({ value }: { value?: string }) => <div className="f"><label className="l" htmlFor="order-name">What should we call you?</label><input id="order-name" name="name" autoComplete="given-name" required maxLength={40} defaultValue={value} placeholder="Your name" /></div>;
