import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionBody } from "@/components/ArticleSection";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { GuideCards, OrderButtons } from "@/components/Guides";
import { JsonLd } from "@/components/JsonLd";
import { Languages } from "@/components/Languages";
import { Plate } from "@/components/plate/Plate";
import { getPolicy, policies } from "@/components/policies";
import { getBlogPost, type BlogPost } from "@/data/blog";
import { getLandingPage, landingPages } from "@/data/pages";
import { site } from "@/data/site";
import { topicOf } from "@/data/translations";
import { businessSchema, faqSchema, pageMetadata, searchOrigin } from "@/lib/seo";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [...landingPages, ...policies].map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (policy) return { ...pageMetadata(`${policy.title} | eplate.my`, policy.description, `/${slug}/`), ...(policy.draft ? { robots: { index: false, follow: false } } : {}) };
  const page = getLandingPage(slug);
  if (!page) return {};
  return pageMetadata(page.title, page.description, `/${page.slug}/`);
}

export default async function LandingPage({ params }: Props) {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (policy) return <policy.Page />;
  const page = getLandingPage(slug);
  if (!page) notFound();
  const guides = page.guides.map(getBlogPost).filter((post): post is BlogPost => Boolean(post));

  const topic = topicOf(`/${page.slug}/`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${searchOrigin}/${page.slug}/#service`,
    name: page.h1,
    description: page.description,
    url: `${searchOrigin}/${page.slug}/`,
    provider: businessSchema(),
    areaServed: { "@type": "Place", name: "Johor Bahru and surrounding areas" },
    offers: { "@type": "Offer", price: String(site.pricing.packagePrice), priceCurrency: "MYR" }
  };

  return (
    <main className="in page">
      <JsonLd data={jsonLd} />
      {page.faqs ? <JsonLd data={faqSchema(page.faqs)} /> : null}
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: page.name, path: `/${page.slug}/` }]} />
      <div className="duo">
        <div>
          {topic ? <Languages topic={topic} current="en" /> : null}
          <h1>{page.h1}</h1>
          <p className="lead">{page.intro}</p>
          <p><b>RM{site.pricing.packagePrice} per car, installed.</b> Battery-electric and hydrogen cars only.</p>
          <OrderButtons />
        </div>
        <div>
          <div className="lift"><Plate /></div>
          <p className="small mute" style={{ margin: "12px 0 22px" }}>Illustration only. Final plate follows JPJ’s format.</p>
          <ul className="ticks">{page.points.map((point) => <li key={point.title}><b>{point.title}</b>{point.body}</li>)}</ul>
        </div>
      </div>
      {page.sections.map((section) => (
        <section className="block" key={section.title}>
          <h2>{section.title}</h2>
          <SectionBody section={section} />
        </section>
      ))}
      {page.faqs ? <section className="block"><h2>Common questions</h2><div className="faqlist">{page.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></section> : null}
      <section className="block">
        <h2>Where we fit your plates</h2>
        <p>{site.workshop.name}, {site.workshop.address}. {site.workshop.hours}. <a target="_blank" rel="noopener" href={site.workshop.mapUrl}>Open map</a></p>
        <ul className="links">{landingPages.filter((item) => item.slug !== page.slug).map((item) => <li key={item.slug}><Link href={`/${item.slug}/`}>{item.name}</Link></li>)}</ul>
      </section>
      <section style={{ marginTop: 64 }}><h2 style={{ fontSize: "clamp(28px, 3.2vw, 40px)" }}>Helpful guides</h2><GuideCards posts={guides} /></section>
    </main>
  );
}
