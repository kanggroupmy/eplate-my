import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { getLandingPage, landingPages } from "@/data/pages";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { businessSchema, pageMetadata, searchOrigin } from "@/lib/seo";
import { site } from "@/data/site";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return landingPages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getLandingPage((await params).slug);
  if (!page) return {};
  return pageMetadata(page.title, page.description, `/${page.slug}/`);
}

export default async function LandingPage({ params }: Props) {
  const page = getLandingPage((await params).slug);
  if (!page) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${searchOrigin}/${page.slug}/#service`,
    name: page.h1,
    description: page.description,
    url: `${searchOrigin}/${page.slug}/`,
    provider: businessSchema(),
    areaServed: { "@type": "Place", name: "Johor Bahru and surrounding areas" },
    offers: {
      "@type": "Offer",
      price: String(site.pricing.packagePrice),
      priceCurrency: "MYR"
    }
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <header className="hero">
        <div className="hero-inner">
          <Link className="eyebrow" href="/">ePlate.my</Link>
          <h1>{page.h1}</h1>
          <p className="hero-copy">{page.intro}</p>
          <div className="actions">
            <Link className="btn" href="/order">Start order</Link>
            <a className="btn-wire" href={site.workshop.mapUrl}>Open map</a>
          </div>
        </div>
      </header>
      <main>
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: page.h1, path: `/${page.slug}/` }]} />
        {page.sections.map((section) => (
          <section className="section narrow" key={section.title}>
            <div className="eyebrow">{section.eyebrow}</div>
            <h2>{section.title}</h2>
            <p className="muted">{section.body}</p>
            {section.bullets ? (
              <ul className="muted">
                {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            ) : null}
            {section.cta ? <Link className="btn" href={section.cta.href}>{section.cta.label}</Link> : null}
          </section>
        ))}
        <section className="section narrow">
          <h2>Plan your JPJePlate installation</h2>
          <p className="muted">All service areas use the same workshop: {site.workshop.name}, {site.workshop.address}. {site.workshop.hours}.</p>
          <div className="pill-row">
            {landingPages.filter(item => item.slug !== page.slug).map(item => <Link className="pill" href={`/${item.slug}/`} key={item.slug}>{item.h1}</Link>)}
          </div>
          <p className="muted"><Link href="/blog/documents-needed-for-jpjeplate/">Documents to prepare</Link> · <Link href="/blog/jpjeplate-delivery-installation-timeline/">Delivery and installation timeline</Link></p>
        </section>
        {page.related ? (
          <section className="section narrow">
            <div className="eyebrow">Related</div>
            <h2>Nearby JPJePlate pages</h2>
            <div className="pill-row">
              {page.related.map((item) => (
                <Link className="pill" href={item.href} key={item.href}>{item.label}</Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
