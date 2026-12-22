"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Suggestion } from "@/app/order/Contact";
import { Go } from "@/app/order/OrderShell";
import { site } from "@/data/site";
import { suggestEmail } from "@/lib/email-address";
import { checkPartner, STATES, WEEKLY, type PartnerField } from "@/lib/partners";

type Problem = { field?: PartnerField; error: string };

export function PartnerForm() {
  const form = useRef<HTMLFormElement>(null), done = useRef<HTMLHeadingElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const [email, setEmail] = useState(""), [suggestion, setSuggestion] = useState(""), [kept, setKept] = useState("");
  useEffect(() => { if (sent) { done.current?.scrollIntoView({ block: "center" }); done.current?.focus({ preventScroll: true }); } }, [sent]);

  const show = (found: Problem) => {
    setProblem(found);
    if (found.field) form.current?.querySelector<HTMLElement>(`[name="${found.field}"]`)?.focus();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)), checked = checkPartner(data), meant = kept === email ? "" : suggestEmail(email);
    setProblem(null); setSuggestion("");
    if ("error" in checked) return show(checked);
    if (meant) return setSuggestion(meant);
    setBusy(true);
    try {
      const response = await fetch("/api/partners/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (response.ok) setSent(true);
      else show(await response.json() as Problem);
    } catch { setProblem({ error: `We couldn’t send your application. Please try again, or call us on ${site.phoneDisplay}.` }); }
    finally { setBusy(false); }
  }

  if (sent) return <div className="stop" role="status"><h2 ref={done} tabIndex={-1}>Thank you</h2><p style={{ marginTop: 14 }}>We have your application. We’ll contact you when we open in your area.</p><p style={{ margin: 0 }}>Questions? Call <a href={`tel:${site.phone}`}>{site.phoneDisplay}</a>.</p></div>;

  const wrong = (name: PartnerField) => problem?.field === name ? problem.error : "";
  /* The label, the box and what is wrong with it. */
  const field = (name: PartnerField, label: string, box: (props: { id: string; name: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode) => <div className={`f${wrong(name) ? " bad" : ""}`}>
    <label className="l" htmlFor={`partner-${name}`}>{label}</label>
    {box({ id: `partner-${name}`, name, "aria-invalid": Boolean(wrong(name)), "aria-describedby": wrong(name) ? `partner-${name}-error` : undefined })}
    {wrong(name) ? <p className="err" id={`partner-${name}-error`} role="alert">{wrong(name)}</p> : null}</div>;
  const choices = (list: readonly string[]) => <><option value="">Choose</option>{list.map((item) => <option key={item}>{item}</option>)}</>;

  return <form ref={form} className="apply" onSubmit={(event) => void submit(event)} onChange={(event) => { if (problem?.field === (event.target as unknown as HTMLInputElement).name) setProblem(null); }} noValidate>
    <h2>Apply to be a partner</h2>
    {field("workshop", "Workshop name", (props) => <input {...props} autoComplete="organization" maxLength={100} />)}
    {field("state", "State", (props) => <select {...props} defaultValue="">{choices(STATES)}</select>)}
    {field("town", "Town or city", (props) => <input {...props} autoComplete="address-level2" maxLength={80} />)}
    {field("ssm", "SSM number", (props) => <input {...props} autoComplete="off" maxLength={20} />)}
    <fieldset className={`pick two${wrong("onJpjList") ? " bad" : ""}`}><legend>Is your workshop on JPJ’s list of authorised installers?</legend>
      <label><input type="radio" name="onJpjList" value="yes" />Yes</label><label><input type="radio" name="onJpjList" value="no" />Not yet</label>
      {wrong("onJpjList") ? <p className="err" role="alert">{wrong("onJpjList")}</p> : null}</fieldset>
    {field("weekly", "How many cars could you fit in a week?", (props) => <select {...props} defaultValue="">{choices(WEEKLY)}</select>)}
    {field("contact", "Your name", (props) => <input {...props} autoComplete="name" maxLength={80} />)}
    {field("phone", "Mobile number", (props) => <input {...props} type="tel" autoComplete="tel" maxLength={24} />)}
    {field("email", "Email address", (props) => <input {...props} type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); setSuggestion(""); }} />)}
    {suggestion ? <Suggestion value={suggestion} use={() => { setEmail(suggestion); setSuggestion(""); }} keep={() => { setKept(email); setSuggestion(""); }} /> : null}
    <div className="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <Go busy={busy}>{busy ? "Sending…" : "Send my application"}</Go>
    {problem && !problem.field ? <p className="err" role="alert">{problem.error}</p> : null}
    <p className="small mute">We use your details only to contact you about being a partner. See our <Link href="/privacy/">privacy policy</Link>.</p>
  </form>;
}
