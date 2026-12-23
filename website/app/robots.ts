import type { MetadataRoute } from "next";
import { searchOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [process.env.APP_ENV === "sandbox" ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/whatsapp/"] }],
    sitemap: `${searchOrigin}/sitemap.xml`
  };
}
