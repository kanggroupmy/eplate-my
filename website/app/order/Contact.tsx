"use client";
import { useEffect, useRef, useState } from "react";
import { cleanEmail, isEmail, suggestEmail } from "@/lib/email-address";

/** Offers the address they probably meant. */
export function Suggestion({ value, use, keep }: { value: string; use: () => void; keep: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { void box.current?.scrollIntoView({ block: "center" }); }, []);
  return <div className="notice failed" role="alert" ref={box}><p>Did you mean <b className="address">{value}</b>?</p>
    <div className="row"><button className="btn" type="button" onClick={use}>Yes, use that</button><button className="btn alt" type="button" onClick={keep}>No, mine is right</button></div></div>;
}

/** Where updates go. A guest typed it without a check, so they can correct it. It sits inside other forms, so it is not one itself. */
export function Contact({ email, busy, save }: { email: string; busy: boolean; save?: (email: string) => Promise<void> }) {
  const [text, setText] = useState<string | null>(null), [error, setError] = useState(""), [kept, setKept] = useState("");
  const suggestion = text !== null && kept !== text ? suggestEmail(text) : "";
  const done = async () => {
    const next = cleanEmail(text);
    if (!isEmail(next)) return setError("Enter a valid email.");
    if (next !== email) await save?.(next);
    setText(null);
  };
  if (text === null) return <div className="stop buying"><p>We send your receipt and updates to<br /><b className="address">{email}</b></p>{save ? <button className="lk" type="button" onClick={() => { setText(email); setError(""); }}>Change</button> : null}</div>;
  return <div className="stop"><div className={`f${error ? " bad" : ""}`}><label className="l" htmlFor="contact-email">Send my receipt and updates to</label>
    <input id="contact-email" type="email" autoComplete="email" value={text} onChange={(event) => { setText(event.target.value); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void done(); } }} />
    {error ? <p className="err" role="alert">{error}</p> : null}</div>
    {suggestion ? <Suggestion value={suggestion} use={() => setText(suggestion)} keep={() => setKept(text)} /> : <div className="row"><button className="btn" type="button" disabled={busy} onClick={() => void done()}>Save email</button><button className="btn alt" type="button" onClick={() => setText(null)}>Cancel</button></div>}
  </div>;
}
