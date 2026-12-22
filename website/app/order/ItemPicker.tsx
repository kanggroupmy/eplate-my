"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { site } from "@/data/site";
import { isItem, ITEMS, type Item } from "@/lib/domain";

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
    <p className="small mute">Fitting is included. Need both plates and the sticker? Call us on {site.whatsappDisplay}.</p>
    <div className="row act">{back}<button className="btn" disabled={busy}>Continue</button></div>
  </form>;
}

/* The sign-in link opens in a new tab, so what they chose before it is kept on this device for a day. */
const KEY = "eplate-item", DAY = 86400000;
export function rememberItem(item: Item | "") {
  try { if (item) localStorage.setItem(KEY, `${item} ${Date.now()}`); else localStorage.removeItem(KEY); } catch { /* storage is off: they choose again */ }
}
export function rememberedItem(): Item | "" {
  try {
    const [item, at] = (localStorage.getItem(KEY) || "").split(" ");
    return isItem(item) && Date.now() - Number(at) < DAY ? item : "";
  } catch { return ""; }
}
