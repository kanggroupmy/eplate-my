import type { Metadata } from "next";
import { site } from "@/data/site";

// Search identity is independent of Auth callbacks and preview deployment URLs.
export const searchOrigin = "https://eplate.my";
export const socialImage = { url: `${searchOrigin}/opengraph-image`, width: 1200, height: 630, alt: "eplate.my: JPJePlate ordering and fitting in Johor Bahru" };

export function pageMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: `${searchOrigin}${path}` },
    ...(process.env.APP_ENV === "sandbox" ? { robots: { index: false, follow: false } } : {}),
    openGraph: { title, description, url: `${searchOrigin}${path}`, siteName: site.name, locale: "en_MY", type: "website", images: [socialImage] },
    twitter: { card: "summary_large_image", title, description, images: [socialImage.url] }
  };
}

export function faqSchema(faqs: Array<{ question: string; answer: string }>) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })) };
}

export function businessSchema() {
  return {
    "@type": "AutomotiveBusiness",
    "@id": `${searchOrigin}/#business`,
    name: site.workshop.label,
    url: `${searchOrigin}/`,
    image: socialImage.url,
    description: "JPJePlate order support and installation at One Auto Motoring in Permas Jaya, Johor Bahru.",
    address: { "@type": "PostalAddress", streetAddress: "34, Jalan Permas 9/7, Permas Jaya", addressLocality: "Johor Bahru", addressRegion: "Johor", postalCode: "81750", addressCountry: "MY" },
    telephone: `+${site.whatsappNumber}`,
    hasMap: site.workshop.mapUrl,
    priceRange: `RM${site.pricing.packagePrice}`,
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "18:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "13:00" }
    ],
    areaServed: ["Johor Bahru", "Skudai", "Tebrau", "Pasir Gudang", "Iskandar Puteri"].map(name => ({ "@type": "Place", name }))
  };
}
