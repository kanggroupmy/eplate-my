"use client";
import { useState } from "react";
import { malaysiaDate } from "@/lib/fitting";
import { shortWhen, timeOf, type Slot } from "./client";
import { Go } from "./OrderShell";

/** Groups times by their Malaysian day, as [2026-12-31, times]. */
export function byDay<T>(items: T[], time: (item: T) => string): [string, T[]][] {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const day = malaysiaDate(Date.parse(time(item)));
    days.set(day, [...(days.get(day) || []), item]);
  }
  return [...days];
}
const part = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-MY", { timeZone: "UTC", ...options });

/** Choose a day, then a time. */
export function FittingPicker({ slots, busy, verb, book }: { slots: Slot[]; busy: boolean; verb: string; book: (slot: Slot) => void }) {
  const days = byDay(slots, (slot) => slot.starts_at);
  const [chosenDay, setDay] = useState(""), [id, setId] = useState("");
  const [day, times] = days.find(([value]) => value === chosenDay) || days[0] || ["", []];
  const slot = times.find((item) => item.id === id);
  if (!day) return <p>No times are open right now. Please check again tomorrow.</p>;
  return <form className="when" onSubmit={(event) => { event.preventDefault(); if (slot) book(slot); }}>
    <fieldset><legend>Day</legend><div className="days">{days.map(([value]) => <label key={value}><input type="radio" name="day" value={value} checked={value === day} onChange={() => { setDay(value); setId(""); }} /><span><small>{part(value, { weekday: "short" })}</small><b>{part(value, { day: "numeric" })}</b><small>{part(value, { month: "short" })}</small></span></label>)}</div></fieldset>
    <fieldset><legend>Time on {part(day, { weekday: "long", day: "numeric", month: "long" })}</legend><div className="times">{times.map((item) => <label key={item.id}><input type="radio" name="slot_id" value={item.id} checked={item.id === id} onChange={() => setId(item.id)} /><span>{timeOf(item.starts_at)}</span></label>)}</div></fieldset>
    <Go busy={busy} disabled={!slot}>{slot ? `${verb} ${shortWhen(slot.starts_at)}` : "Choose a time"}</Go>
  </form>;
}
