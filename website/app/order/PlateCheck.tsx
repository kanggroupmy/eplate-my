"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { prettyNumber, setPlateNumber, usePlateNumber } from "@/components/plate/number";
import { checkPlate } from "@/lib/details";
import { client } from "./client";
import { Go } from "./OrderShell";

const { request } = client("customer");
/** Asks for the plate and emails the order link to the address used to order. It never says whether an order exists. */
export function PlateCheck({ email, back }: { email: () => void; back: ReactNode }) {
  const typed = usePlateNumber();
  const [plate, setPlate] = useState(() => prettyNumber(typed)), [error, setError] = useState(""), [busy, setBusy] = useState(false), [asked, setAsked] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const website = new FormData(event.currentTarget).get("website") || undefined, problem = checkPlate(plate);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try { await request("/api/auth/find/", { plate, website }); setAsked(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Please try again."); }
    finally { setBusy(false); }
  }
  if (asked) return <div className="stop" role="status"><h2>Check your email</h2>
    <p style={{ marginTop: 14 }}>If we have an order for <b>{plate.toUpperCase()}</b>, we’ll send a link to the email address used to order. Open it within 15 minutes.</p>
    <p className="small mute">Nothing there? Look in your spam folder. We send at most one link every 15 minutes and three a day for each plate.</p>
    <div className="row"><button className="btn alt" type="button" onClick={email}>Use my email address</button><button className="btn alt" type="button" onClick={() => setAsked(false)}>Try another plate</button></div></div>;
  return <form onSubmit={(event) => void submit(event)} noValidate>
    <div className={`f${error ? " bad" : ""}`}><label className="l" htmlFor="check-plate">Plate number</label>
      <input id="check-plate" className="num" value={plate} maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="JB 2027 J" aria-invalid={Boolean(error)} aria-describedby="check-plate-note" onChange={(event) => { setPlate(event.target.value); setPlateNumber(event.target.value); setError(""); }} />
      <p className={error ? "err" : "h"} id="check-plate-note" role={error ? "alert" : undefined}>{error || "We email a link to the address used to order. We never show who ordered."}</p></div>
    <div className="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <div className="row act">{back}<Go busy={busy}>{busy ? "Sending…" : "Email me the link"}</Go></div>
    <p style={{ marginTop: 28 }}>Or <button className="lk" type="button" onClick={email}>use my email address</button></p>
  </form>;
}
