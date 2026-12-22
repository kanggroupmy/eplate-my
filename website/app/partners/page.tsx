import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { site } from "@/data/site";
import { pageMetadata } from "@/lib/seo";
import { PartnerForm } from "./PartnerForm";

export const metadata: Metadata = pageMetadata(
  "Become a JPJePlate fitting partner | eplate.my",
  "eplate.my is looking for JPJePlate installers outside Johor Bahru. Get customers in your area: we bring the orders, you do the fitting.",
  "/partners/"
);

export default function PartnersPage() {
  return (
    <main className="in page">
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Become a partner", path: "/partners/" }]} />
      <div className="join">
        <div>
          <h1>We’re looking for partners in other areas</h1>
          <p className="lead">Get JPJePlate customers in your area. We bring the orders, you do the fitting.</p>
          <h2>How it works</h2>
          <ol className="tl">
            <li><b>The customer orders online</b>They order and pay on eplate.my.</li>
            <li><b>The plates go to your workshop</b>The customer books a time with you.</li>
            <li><b>You fit them</b>The customer drives home with their new plates.</li>
          </ol>
          <h2>Who can apply</h2>
          <p>Workshops outside Johor Bahru, on <a target="_blank" rel="noopener" href={site.workshop.jpjListUrl}>JPJ’s list of authorised installers</a>. Not on the list yet? You can still apply, but you’ll need to be on it before you fit for us.</p>
          <h2>What happens next</h2>
          <p>We’ll contact you when we open in your area.</p>
          <p className="small mute">This is eplate.my’s own partner programme. It is not run or approved by JPJ.</p>
        </div>
        <div className="step"><PartnerForm /></div>
      </div>
    </main>
  );
}
