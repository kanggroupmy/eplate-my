import type { Metadata } from "next";
import Link from "next/link";
import { GuideCards } from "@/components/Guides";
import { CloserLook } from "@/components/home/CloserLook";
import { Compare } from "@/components/home/Compare";
import { Hero } from "@/components/home/Hero";
import { PlateSet } from "@/components/home/PlateSet";
import { JsonLd } from "@/components/JsonLd";
import { getBlogPost, type BlogPost } from "@/data/blog";
import { homeFaqs } from "@/data/faq";
import { site } from "@/data/site";
import { businessSchema, faqSchema, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  `JPJePlate Installer Johor Bahru | Electronic Number Plate RM${site.pricing.packagePrice} | eplate.my`,
  `Order your JPJePlate electronic number plate (eplate) online and have it fitted in Permas Jaya, Johor Bahru. RM${site.pricing.packagePrice} per car, installed.`,
  "/"
);

const steps = [
  ["Day 1, online", "You order", "Fill in your car details, upload your VOC (Geran) and pay online. You can also upload it after you pay."],
  ["Within 1 working day", "We submit", "Once we have your VOC (Geran), we check your details against it and place your order with JPJePlate."],
  ["3 to 7 working days", "Plates arrive", "They come straight to our workshop. We email you to choose a fitting time."],
  ["Your chosen time", "We fit them", "Drive to Permas Jaya. Fitting takes minutes."]
];
const featured = ["ev-number-plate-malaysia", "eplate-price-malaysia-rm150", "documents-needed-for-jpjeplate"].map(getBlogPost).filter((post): post is BlogPost => Boolean(post));

export default function HomePage() {
  return (
    <main>
      <JsonLd data={{ "@context": "https://schema.org", ...businessSchema() }} />
      <JsonLd data={faqSchema(homeFaqs)} />
      <Hero />
      <Compare />
      <PlateSet />
      <CloserLook />

      <section className="band price" id="price" style={{ paddingTop: 0 }}><div className="in"><div className="card">
        <div><h2>One price, all in</h2><div className="big"><small>RM</small>{site.pricing.packagePrice}</div>
          <p>Per car. There is nothing more to pay at the workshop.</p>
          <Link className="btn" href="/order/" style={{ marginTop: 12 }}>Order my plate</Link></div>
        <ul className="ticks">
          <li><b>Full JPJePlate set</b>Front and rear plates, RFID sticker and security screws.</li>
          <li><b>Order handling</b>We check your details and submit the order to JPJePlate.</li>
          <li><b>Delivery to our workshop</b>Your plates come to us, so you don’t wait at home for a parcel.</li>
          <li><b>Fitting in Permas Jaya</b>We fit both plates at our Johor Bahru workshop.</li>
          <li><b>Invoice</b>Sent after your payment is confirmed.</li>
        </ul>
      </div></div></section>

      <section className="band how" id="how"><div className="in"><div className="hd"><h2>Four steps, one trip</h2></div>
        <ol>{steps.map(([when, title, body]) => <li key={title}><p className="t">{when}</p><h3>{title}</h3><p>{body}</p></li>)}</ol>
      </div></section>

      <section className="band shop" id="workshop"><div className="in"><div className="card">
        <div><h2>Eplate fitting in Johor Bahru</h2>
          <address>{site.workshop.name}<br />34 Jalan Permas 9/7, Permas Jaya<br />81750 Johor Bahru, Johor</address>
          <p className="listed"><a target="_blank" rel="noopener" href={site.workshop.jpjListUrl}>On JPJ’s list of JPJePlate authorised installers</a></p>
          <div className="row"><a className="btn wh" target="_blank" rel="noopener" href={site.workshop.mapUrl}>Open in Google Maps</a></div></div>
        <table className="hrs"><caption>Opening hours</caption><tbody>
          <tr><th scope="row">Monday to Friday</th><td>9am – 6pm</td></tr><tr><th scope="row">Saturday</th><td>9am – 1pm</td></tr><tr><th scope="row">Sunday</th><td>Closed</td></tr>
        </tbody></table>
      </div></div></section>

      <section className="band gui"><div className="in"><div className="hd"><h2>Eplate guides</h2></div><GuideCards posts={featured} /><p className="more"><Link className="btn alt" href="/blog/">See all guides</Link></p></div></section>

      <section className="band q" id="faq"><div className="in">
        <div className="hd"><h2>Questions, answered</h2><p className="mute">Need more help? Call <a href={`tel:${site.phone}`}>{site.phoneDisplay}</a> or <a href={`mailto:${site.email}`}>email us</a>.</p></div>
        <div className="faqs">{homeFaqs.map((faq, index) => <details key={faq.question} open={index === 0}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div>
      </div></section>

      <section className="band end"><div className="in"><h2>Ready for your new plate?</h2><p>It takes about a minute to start.</p>
        <div className="row"><Link className="btn wh" href="/order/">Order my plate</Link><Link className="btn alt" href="/check/">Check my order</Link></div></div></section>
    </main>
  );
}
