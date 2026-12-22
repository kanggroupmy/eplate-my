"use client";
import { useSyncExternalStore } from "react";

/* The plate number a visitor types is shared by every picture on the site. It stays in this tab and is never sent or stored. */
export const SAMPLE_NUMBER = "JB2027J";
let current = "";
const listeners = new Set<() => void>();

export const cleanNumber = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 13);
export const splitNumber = (value: string) => {
  const match = /^([A-Z]*)(\d*)([A-Z]*)(.*)$/.exec(value) || ["", value, "", "", ""];
  return [match[1], match[2], match[3] + match[4]].filter(Boolean);
};
export const prettyNumber = (value: string) => splitNumber(value).join(" ");
export const isPlausibleNumber = (value: string) => value.length < 14 && /^[A-Z]{1,12}\d{1,4}[A-Z]{0,2}$/.test(value);

export function setPlateNumber(value: string) {
  const next = cleanNumber(value);
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const usePlateNumber = () => useSyncExternalStore(subscribe, () => current, () => "");
