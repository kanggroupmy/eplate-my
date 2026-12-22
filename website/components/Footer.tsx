import Link from "next/link";
import { landingPages } from "@/data/pages";
import { isConfirmed, privacyFacts, refundFacts } from "@/data/policies";
import { site } from "@/data/site";
import { Wordmark } from "./Wordmark";

const links = (kind: "area" | "service") => landingPages.filter((page) => page.kind === kind).map((page) => <Link href={`/${page.slug}/`} key={page.slug}>{page.name}</Link>);

export function Footer() {
  return (
    <footer className="sf"><div className="in">
      <div><Link className="logo" href="/" aria-label="eplate.my home"><Wordmark /></Link>
        <p>An independent service by {site.workshop.name} This is not a JPJ or government website, and it is not affiliated with Tesla or any other car maker.</p>
        <p>© 2026 {site.workshop.name}<br />{site.workshop.registration}</p></div>
      <div><b>Order</b><Link href="/order/">Order my plate</Link><Link href="/check/">Check my order</Link>{links("service")}</div>
      <div><b>Areas we serve</b>{links("area")}</div>
      <div><b>Help</b><a href={`tel:${site.phone}`}>Call {site.phoneDisplay}</a><a href={`mailto:${site.email}`}>Email us</a><Link href="/blog/">Guides</Link><Link href="/#faq">Questions</Link><Link href="/#workshop">Workshop and hours</Link><Link href="/partners/">Become a partner</Link>{isConfirmed(privacyFacts) ? <Link href="/privacy/">Privacy policy</Link> : null}{isConfirmed(refundFacts) ? <Link href="/refunds/">Cancellations and refunds</Link> : null}</div>
    </div></footer>
  );
}
