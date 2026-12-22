"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";

const TYPES = [["bev", "Battery-electric car"], ["fcev", "Hydrogen fuel cell car"], ["hybrid", "Hybrid or plug-in hybrid"], ["ice", "Petrol or diesel"]] as const;
export const typeLabel = (type: string) => TYPES.find(([value]) => value === type)?.[1] || "";
export const canUsePlate = (type: string) => type === "bev" || type === "fcev";

export function CarType({ value, choose }: { value: string; choose: (type: string) => void }) {
  const [type, setType] = useState(value), [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); if (type) choose(type); else setError("Choose your car type to continue."); };
  return <form onSubmit={submit} noValidate>
    <fieldset className="pick"><legend style={{ fontSize: 20, marginBottom: 16 }}>What type of car is it?</legend>
      {TYPES.map(([key, title]) => <label key={key}><input type="radio" name="type" value={key} checked={type === key} onChange={() => { setType(key); setError(""); }} />{title}</label>)}
      {error ? <p className="err" role="alert">{error}</p> : null}</fieldset>
    <div className="row act"><button className="btn" type="submit">Continue</button></div>
  </form>;
}

export const NOT_YET = "JPJePlate isn’t open to your car yet";
export function NotYet({ back }: { back: () => void }) {
  return <div className="stop"><p>It is only for battery-electric and hydrogen cars today. You don’t need to pay or do anything. Your current plates stay as they are.</p>
    <div className="row" style={{ marginTop: 20 }}><Link className="btn" href="/blog/jpjeplate-ice-hybrid-malaysia-rollout/">Read what JPJ has said</Link><button className="btn alt" type="button" onClick={back}>Change my car type</button></div></div>;
}
