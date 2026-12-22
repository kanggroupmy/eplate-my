import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { SectionBody } from "@/components/ArticleSection";
import { GuideCards, OrderButtons } from "@/components/Guides";
import { JsonLd } from "@/components/JsonLd";
import { Languages } from "@/components/Languages";
import { Plate } from "@/components/plate/Plate";
import { blogPosts, getBlogPost } from "@/data/blog";
import { topicOf } from "@/data/translations";
import { faqSchema, pageMetadata, searchOrigin, socialImage } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";

const longDate = (value: string) => new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" }).format(new Date(`${value}T00:00:00+08:00`));

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getBlogPost((await params).slug);
  if (!post) return {};
  const metadata = pageMetadata(`${post.title} | eplate.my`, post.description, `/blog/${post.slug}/`);
  const image = post.image ? { url: `${searchOrigin}${post.image.src}`, width: post.image.width, height: post.image.height, alt: post.image.alt } : socialImage;
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article", publishedTime: post.datePublished, modifiedTime: post.dateModified, images: [image] }, twitter: { ...metadata.twitter, images: [image.url] } };
}

export default async function BlogPostPage({ params }: Props) {
  const post = getBlogPost((await params).slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${searchOrigin}/blog/${post.slug}/#article`,
    headline: post.title,
    description: post.description,
    author: { "@type": "Organization", name: "eplate.my", url: `${searchOrigin}/` },
    publisher: {
      "@type": "Organization",
      name: "eplate.my",
      logo: { "@type": "ImageObject", url: socialImage.url }
    },
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    mainEntityOfPage: `${searchOrigin}/blog/${post.slug}/`,
    image: post.image ? `${searchOrigin}${post.image.src}` : socialImage.url,
    ...(post.citation ? { citation: post.citation } : {})
  };

  const others = blogPosts.filter((item) => item.slug !== post.slug);
  const next = [...others.filter((item) => item.category === post.category), ...others.filter((item) => item.category !== post.category)].slice(0, 2);
  const topic = topicOf(`/blog/${post.slug}/`);
  const anchor = (index: number) => `part-${index + 1}`;

  return (
    <main className="in page">
      <JsonLd data={jsonLd} />
      {post.faqs ? <JsonLd data={faqSchema(post.faqs)} /> : null}
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Guides", path: "/blog/" }, { name: post.title, path: `/blog/${post.slug}/` }]} />
      <div className="art">
        <article>
          {topic ? <Languages topic={topic} current="en" /> : null}
          <h1>{post.title}</h1>
          <p className="mute" style={{ marginTop: 14 }}><time dateTime={post.dateModified}>Updated {longDate(post.dateModified)}</time></p>
          <div className="ans"><p>{post.answer}</p></div>
          {post.image ? <figure><Image src={post.image.src} alt={post.image.alt} width={post.image.width} height={post.image.height} sizes="(max-width: 860px) 100vw, 840px" /><figcaption>{post.image.caption}</figcaption></figure> : null}
          {post.plate ? <figure>{post.plate === "taxi" ? <Plate kind="taxi" number="GET1234" /> : <Plate />}<figcaption>{post.plate === "taxi" ? "Our drawing of the taxi plate, with a sample number." : "Illustration only. Final plate follows JPJ’s format."}</figcaption></figure> : null}
          {post.sections.map((section, index) => (
            <section key={section.heading || "intro"}>
              {section.opinion ? <p className="opin">Our opinion</p> : null}
              {section.heading ? <h2 id={anchor(index)}>{section.heading}</h2> : null}
              <SectionBody section={section} />
            </section>
          ))}
          {post.faqs ? <section><h2>Common questions</h2><div className="faqlist">{post.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></section> : null}
          <h2>Source</h2>
          <p>{post.citation ? <><a href={post.citation} target="_blank" rel="noopener noreferrer">{post.citationLabel || "Background reading on RFID and TID"}</a>{post.secondaryCitation ? <>, <a href={post.secondaryCitation} target="_blank" rel="noopener noreferrer">{post.secondaryCitationLabel || post.secondaryCitation}</a></> : null}{post.moreSources?.map((source) => <span key={source.url}>, <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></span>)}, <a href="https://jpjeplate.jpj.gov.my" target="_blank" rel="noopener">official JPJePlate website</a></> : <a href="https://jpjeplate.jpj.gov.my" target="_blank" rel="noopener">Official JPJePlate website</a>}</p>
          {post.notOrderable ? <p style={{ marginTop: 34 }}><b>Have an electric car?</b> You can order its JPJePlate today.</p> : null}
          <OrderButtons />
          <h2>Read next</h2>
          <GuideCards posts={next} />
        </article>
        <nav aria-label="On this page"><b>On this page</b>{post.sections.map((section, index) => section.heading ? <a href={`#${anchor(index)}`} key={section.heading}>{section.heading}</a> : null)}</nav>
      </div>
    </main>
  );
}
