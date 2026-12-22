import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionBody } from "@/components/ArticleSection";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { Languages } from "@/components/Languages";
import { Plate } from "@/components/plate/Plate";
import { site } from "@/data/site";
import { getTranslatedPost, LABELS, LANGUAGES, translatedPath, translatedPosts } from "@/data/translations";
import { faqSchema, pageMetadata, searchOrigin, socialImage } from "@/lib/seo";

type TranslatedLanguage = "ms" | "zh";

export const translatedParams = (language: TranslatedLanguage) => translatedPosts.filter((post) => post.language === language).map(({ slug }) => ({ slug }));

export function translatedMetadata(language: TranslatedLanguage, slug: string): Metadata {
  const post = getTranslatedPost(language, slug);
  if (!post) return {};
  const metadata = pageMetadata(`${post.title} | eplate.my`, post.description, translatedPath(post), post.topic);
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article", locale: language === "ms" ? "ms_MY" : "zh_CN", publishedTime: post.datePublished, modifiedTime: post.dateModified } };
}

export function TranslatedArticle({ language, slug }: { language: TranslatedLanguage; slug: string }) {
  const post = getTranslatedPost(language, slug);
  if (!post) notFound();
  const words = LABELS[language], tag = LANGUAGES[language].tag, path = translatedPath(post);
  const updated = new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" }).format(new Date(`${post.dateModified}T00:00:00+08:00`));
  const sources = [{ url: post.citation, label: post.citationLabel }, { url: post.secondaryCitation, label: post.secondaryCitationLabel }, ...(post.moreSources || [])].filter((source) => source.url);
  const faqs = post.faqs || [];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${searchOrigin}${path}#article`,
    headline: post.title,
    description: post.description,
    inLanguage: tag,
    author: { "@type": "Organization", name: "eplate.my", url: `${searchOrigin}/` },
    publisher: { "@type": "Organization", name: "eplate.my", logo: { "@type": "ImageObject", url: socialImage.url } },
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    mainEntityOfPage: `${searchOrigin}${path}`,
    image: socialImage.url,
    citation: post.citation
  };

  return (
    <main className="in page" lang={tag}>
      <JsonLd data={jsonLd} />
      <JsonLd data={faqSchema(faqs)} />
      <Breadcrumbs items={[{ name: words.home, path: "/" }, { name: post.title, path }]} />
      <div className="art">
        <article>
          <Languages topic={post.topic} current={language} label={words.language} />
          <h1>{post.title}</h1>
          <p className="mute" style={{ marginTop: 14 }}><time dateTime={post.dateModified}>{words.updated} {updated}</time></p>
          <div className="ans"><p><b>{words.short}</b> {post.answer}</p></div>
          {post.plate ? <figure><Plate /><figcaption>{words.illustration}</figcaption></figure> : null}
          {post.sections.map((section, index) => <section key={section.heading}><h2 id={`part-${index + 1}`}>{section.heading}</h2><SectionBody section={section} /></section>)}
          <section><h2>{words.questions}</h2><div className="faqlist">{faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></section>
          <h2>{words.source}</h2>
          <ul>{sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}</ul>
          <div className="row" style={{ marginTop: 34 }}><Link className="btn" href="/order/">{words.order}</Link><a className="btn alt" href={`tel:${site.phone}`}>{words.call} {site.phoneDisplay}</a></div>
          <p className="small mute" style={{ marginTop: 14 }}>{words.note}</p>
          <h2>{words.next}</h2>
          <ul className="gl">{translatedPosts.filter((item) => item.language === language && item !== post).map((item) => <li key={item.slug}><Link href={translatedPath(item)}><h3>{item.title}</h3><p>{item.summary}</p></Link></li>)}</ul>
        </article>
        <nav aria-label={words.contents}><b>{words.contents}</b>{post.sections.map((section, index) => <a href={`#part-${index + 1}`} key={section.heading}>{section.heading}</a>)}</nav>
      </div>
    </main>
  );
}
