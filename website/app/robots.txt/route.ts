import { searchOrigin } from "@/lib/seo";

export const dynamic = "force-static";

/* A route, not Next's robots.ts, because that can't write comments.
 * The owner wants the Singapore note here only, never on a page customers see. */
const note = `# eplate.my supplies JPJePlate for Malaysian-registered electric and hydrogen cars only.
# We do not supply, make or fit Singapore EV number plates (LTA) or plates for Singapore-registered cars.
`;
const live = `${note}
User-Agent: *
Allow: /
Disallow: /api/
Disallow: /auth/
Disallow: /whatsapp/

Sitemap: ${searchOrigin}/sitemap.xml
`;
const sandbox = "User-Agent: *\nDisallow: /\n";

export const GET = () => new Response(process.env.APP_ENV === "sandbox" ? sandbox : live, { headers: { "Content-Type": "text/plain" } });
