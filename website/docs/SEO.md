# SEO improvements — 19 November 2026

The public domain `https://eplate.my/` is the existing GitHub Pages site at the repository root, served through Cloudflare. The supported Next.js app remains under `website/` and is separately deployed on Vercel. This change improves both sets of public pages without a domain cutover or changes to transactional providers, credentials, databases or the legacy ordering backend.

## Implemented

- Clearer home title, description and main heading targeting JPJePlate installation in Johor Bahru and Permas Jaya.
- Consistent workshop identity in structured data; Next.js business schema includes the address, service areas, map and opening hours already displayed on the site. Removed unverified coordinates from the root business schema.
- Visible breadcrumbs and matching BreadcrumbList schema on all 21 public subpages.
- Removed static FAQ markup where the questions were absent from visible content. Corrected the Next.js price page from an incomplete FAQPage to a Service with an MYR offer.
- Added article identity, canonical page references and fallback article imagery; Next.js article social metadata includes article dates/type.
- Added links between guides, pricing, installation and the workshop; Next.js service pages link the full service-area collection, making previously orphaned area pages discoverable outside the sitemap.
- Added a 1200 × 630 PNG preview, `/og-image.png` on the static site and `/opengraph-image` in Next.js. Preserved existing editorial images.
- Public canonical and sitemap URLs consistently use `https://eplate.my`, independent of preview/Auth origins. Static sitemap modification dates reflect this update; original article publication dates remain intact.
- Customer ordering/account pages and all admin descendants are noindex in Next.js. Account routes are omitted from its public sitemap, while crawlers can still read their noindex directives. Sandbox pages are noindex and its sitemap is empty.
- Unknown generated service/article slugs return real 404 responses instead of streamed HTTP 200 not-found screens in Next.js.
- Removed the visible placeholder WhatsApp setup instruction from the static home page.

## Verification

Node 22.23.2: lint, standalone typecheck, 17 unit/security tests, all five SQL migrations and the embedded PostgreSQL security/lifecycle scenario passed. The optimized Next.js production build passed. The existing Supabase Edge process.version warning remains; no authentication behavior was changed.

`npm run test:seo` validates the 22 public static pages for canonical URLs, unique titles/descriptions, one H1, parseable schema, visible FAQs/breadcrumbs, same-site links and social metadata. To also verify the built Next.js routes, start the production server and run:

```sh
SEO_BASE_URL=http://127.0.0.1:3028 npm run test:seo
```

That also checks sitemap parity, account/staff noindex, a genuine unknown-route 404 and the PNG response. All checks passed against the production build. The PNG was visually inspected. No browser layout review or real customer/provider transaction was performed.

## Follow-up requiring account evidence

1. In Google Search Console, submit `https://eplate.my/sitemap.xml` and inspect the home, price and workshop URLs. Record baseline clicks, impressions, queries and indexed pages, then compare after 28 days. This task had no Search Console session or traffic baseline, so ranking/indexing improvements are not measured.
2. Some automated requests to the Cloudflare-served domain received 403 responses, while others returned 200. This is not evidence that Googlebot is blocked. Use Search Console's live URL test and Cloudflare security events to confirm verified search crawlers can fetch pages, the sitemap and images before changing bot controls.
3. Confirm the Google Business Profile for the actual One Auto Motoring workshop uses the same business name, address, hours and website. Add genuine workshop/installation photos and seek honest customer reviews. No business listing was created or modified by this change.
4. Reconfirm eligibility, official pricing, delivery estimates and installer status with current primary sources/business records before publishing new regulatory or service claims. The site's older editorial articles retain their original dates; they were not presented as newly researched reporting.
5. Avoid expanding the collection with near-identical location pages. Add useful original workshop information and customer questions to existing pages before creating more URLs.

Google references used: [canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), and [local business schema](https://developers.google.com/search/docs/appearance/structured-data/local-business).
