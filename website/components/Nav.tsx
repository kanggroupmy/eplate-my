"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "./Wordmark";

const LINKS = [["/#compare", "Old vs new"], ["/#price", "Price"], ["/#how", "How it works"], ["/#workshop", "Workshop"], ["/blog/", "Guides"], ["/check/", "Check my order"]];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    /* On the home page the header stays clear until the turning car has scrolled away. */
    const update = () => {
      const turn = document.querySelector(".turn");
      setAtTop(window.scrollY < 60 || Boolean(turn && turn.getBoundingClientRect().bottom > window.innerHeight - 60));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);
  const close = () => setOpen(false);
  return (
    <header className={`sh${path === "/" ? " home" : ""}${atTop ? " top" : ""}`}>
      <div className="in">
        <Link href="/" className="logo" aria-label="eplate.my home" onClick={close}><Wordmark /></Link>
        <nav id="menu" className={`menu${open ? " open" : ""}`} aria-label="Main">{LINKS.map(([href, label]) => <Link href={href} key={href} onClick={close}>{label}</Link>)}</nav>
        <Link className="btn" href="/order/" aria-label="Order my plate" onClick={close}>Order<i>&nbsp;my plate</i></Link>
        <button className="mbtn" type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>Menu</button>
      </div>
    </header>
  );
}
