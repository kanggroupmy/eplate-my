"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { SupportLink } from "@/components/Support";
import { ITEMS, type Item } from "@/lib/domain";
import { Go } from "./OrderShell";

const REPLACEMENTS = (Object.keys(ITEMS) as Item[]).filter((item) => item !== "set");
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Choose a replacement part, or a new set too when `all` is set. */
export function ItemPicker({ value = "", all, busy, choose, back }: { value?: Item | ""; all?: boolean; busy?: boolean; choose: (item: Item) => void; back?: ReactNode }) {
  const [item, setItem] = useState<Item | "">(value), [error, setError] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); if (item) choose(item); else setError("Choose what you need to continue."); };
  const option = (key: Item, title: string, note?: string) => <label key={key}><input type="radio" name="item" value={key} checked={item === key} onChange={() => { setItem(key); setError(""); }} /><span>{title}{note ? <small>{note}</small> : null}</span><b>RM{ITEMS[key].price}</b></label>;
  return <form onSubmit={submit} noValidate>
    {all ? <fieldset className="pick priced"><legend>My car needs its first JPJePlate</legend>{option("set", "New JPJePlate set", "Front and rear plates, RFID sticker and security screws")}</fieldset> : null}
    <fieldset className="pick priced"><legend>{all ? "My car has JPJePlate and needs a replacement" : "Which part?"}</legend>{REPLACEMENTS.map((key) => option(key, capital(ITEMS[key].name)))}
      {error ? <p className="err" role="alert">{error}</p> : null}</fieldset>
    <p className="small mute">Fitting is included. Need both plates and the sticker? <SupportLink>Ask us on WhatsApp</SupportLink>.</p>
    <div className="row act">{back}<Go busy={Boolean(busy)}>Continue</Go></div>
  </form>;
}
