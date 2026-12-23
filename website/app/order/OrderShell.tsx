"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Plate } from "@/components/plate/Plate";
import { SupportButton } from "@/components/Support";
import { ITEMS, itemTitle, type Item } from "@/lib/domain";

export type Progress = { step: number; total: number };

/** Who is signed in, shown above every order screen. */
export const Hello = createContext<string | null | undefined>(null);

/** The frame of every order screen: progress and one short task on the left, the visitor's plate and the price beside it. `ask` is off on screens that put Ask higher up themselves. */
export function OrderShell({ title, progress, item = "set", price = ITEMS[item].price, ask = true, children }: { title: string; progress?: Progress; item?: Item; price?: number; ask?: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null), first = useRef(true), name = useContext(Hello);
  /* A new screen starts at the top and is read out, except the one the page opened with. */
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <main className="in flow">
      <div className="step">
        {name ? <p className="hello">Hey, {name}</p> : null}
        {progress ? <><p style={{ margin: 0, fontWeight: 600 }}>Step {progress.step} of {progress.total}</p><div className="prog" role="progressbar" aria-label="Order progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.step}><i style={{ width: `${(progress.step / progress.total) * 100}%` }} /></div></> : null}
        <h1 ref={heading} tabIndex={-1} style={{ fontSize: "clamp(32px, 4.4vw, 48px)", marginBottom: 24 }}>{title}</h1>
        {children}
        {ask ? <Ask>Need help?</Ask> : null}
      </div>
      <aside><div className="lift"><Plate delay={150} /></div><p className="small mute" style={{ marginTop: 20 }}>Illustration only. Final plate follows JPJ’s format.</p>
        <div className="x"><p style={{ marginTop: 22 }}><b>RM{price}, {item === "set" ? "installed" : "fitting included"}</b><br />{item === "set" ? "Front and rear plates, delivery to our workshop, fitting and invoice." : `${itemTitle(item)}.`}</p></div></aside>
    </main>
  );
}

/** A quiet way to WhatsApp us, beside a short question. */
export const Ask = ({ children }: { children: ReactNode }) => <div className="ask"><p>{children}</p><SupportButton /></div>;

/** The main button of a screen. It turns and cannot be pressed twice while we wait. */
export const Go = ({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) => <button className="btn" disabled={busy || disabled} aria-busy={busy}>{children}</button>;
export const Loading = ({ children = "Loading…" }: { children?: ReactNode }) => <p className="loading" role="status">{children}</p>;

/** Covers the page from pressing Pay until ToyyibPay opens. `doing` is what we are busy with now, `url` is set once ToyyibPay is ready. */
export function OpeningPay({ doing, url }: { doing: string; url: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => setSlow(true), 8000); return () => window.clearTimeout(timer); }, [url]);
  return <div className="cover"><div role="status"><p className="loading big" /><h2>Opening ToyyibPay</h2><p>{doing}</p><p className="mute">{slow ? "Still loading. Please wait." : "Please keep this page open."}</p>{url && slow ? <a className="btn" href={url}>Open ToyyibPay</a> : null}</div></div>;
}

export const Summary = ({ rows }: { rows: (string | undefined)[][] }) => <dl className="sum">{rows.filter(([, value]) => value).map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>;
