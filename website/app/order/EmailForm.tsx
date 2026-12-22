"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { suggestEmail } from "@/lib/email-address";
import { client } from "./client";
import { Suggestion } from "./Contact";
import { Go } from "./OrderShell";

const { request } = client("customer");
/** Asks for an email. New customers go straight on with `begin`. Everyone else gets a sign-in link. */
export function EmailForm({ back, staff, begin }: { back?: ReactNode; staff?: boolean; begin?: (email: string, name: string) => void }) {
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState("");
  const [email, setEmail] = useState(""), [suggestion, setSuggestion] = useState(""), [kept, setKept] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget), meant = kept === email ? "" : suggestEmail(email);
    setMessage(""); setSuggestion(meant);
    if (meant) return;
    setBusy(true);
    try {
      if (begin) { await request("/api/auth/guest/", { email, name: data.get("name"), website: data.get("website") || undefined }); begin(email, String(data.get("name"))); }
      else { await request("/api/auth/login/", { email, staff }); setSent(email); }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  if (sent) return <div className="stop" role="status"><h2>Check your email</h2><p style={{ marginTop: 14 }}>We sent a link to <b className="address">{sent}</b>. Open it within 15 minutes, on this device if you can.</p><p className="small mute">Nothing there? Look in your spam folder, or try again.</p><button className="btn alt" type="button" onClick={() => setSent("")}>Use another email</button></div>;
  return <form onSubmit={(event) => void submit(event)}>
    {begin ? <NameField /> : null}
    <div className="f"><label className="l" htmlFor="order-email">Email address</label><input id="order-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.target.value); setSuggestion(""); setMessage(""); }} aria-describedby="order-email-note" /><p className="h" id="order-email-note">{staff ? "We send you a link. Then you enter your password." : begin ? "We send your receipt and order updates here, so check the spelling." : "We send you a link to sign in. No password needed."}</p></div>
    {begin ? <div className="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div> : null}
    {suggestion ? <Suggestion value={suggestion} use={() => { setEmail(suggestion); setSuggestion(""); }} keep={() => { setKept(email); setSuggestion(""); }} /> : null}
    <div className="row act">{back}<Go busy={busy}>{begin ? "Continue" : busy ? "Sending…" : "Send my link"}</Go></div>
    <p className="err" role="alert">{message}</p>
  </form>;
}

export const NameField = ({ value }: { value?: string }) => <div className="f"><label className="l" htmlFor="order-name">What should we call you?</label><input id="order-name" name="name" autoComplete="given-name" required maxLength={40} defaultValue={value} placeholder="Your name" /></div>;
