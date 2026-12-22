import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { isConfirmed, type Policy } from "@/data/policies";

/** Shows a confirmed fact, or a clear marker while the owner has not supplied it. */
export function Fact({ value, need }: { value: string | null; need: string }) {
  return value ? <>{value}</> : <mark>[To be confirmed: {need}]</mark>;
}

export function PolicyPage({ policy, title, path, children }: { policy: Policy; title: string; path: string; children: ReactNode }) {
  return (
    <main className="in page">
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: title, path }]} />
      <div className="art"><article>
        <h1>{title}</h1>
        {isConfirmed(policy) ? null : <div className="ans"><p><b>Draft.</b> This page is not on the live site. The marked details still need to be confirmed.</p></div>}
        <p className="mute"><Fact value={policy.effectiveDate} need="date this page takes effect" /></p>
        {children}
      </article></div>
    </main>
  );
}
