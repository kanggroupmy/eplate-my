"use client";
import Link from "next/link";
import { useState } from "react";
/* The button matters: some mail apps open every link to scan it, which would use up a link that signs in by itself. */
const home = () => {
  const query = new URLSearchParams(window.location.search), order = query.get("order") || "";
  if (query.get("to") === "staff") return "/admin/";
  return /^[a-f0-9-]{36}$/.test(order) ? `/order/?order=${order}` : "/order/?account=1";
};
export function SignIn() {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function open() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/verify/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: window.location.hash.slice(1) }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error);
      window.location.replace(home());
    } catch (failure) {
      setError(failure instanceof Error && failure.message ? failure.message : "Please try again.");
      setBusy(false);
    }
  }
  return <div className="panel"><p>Tap the button to finish signing in.</p><button className="btn" disabled={busy} onClick={() => void open()}>Sign in</button><p role="alert">{error}</p>{error ? <p><Link href={home()}>Ask for a new link</Link></p> : null}</div>;
}
