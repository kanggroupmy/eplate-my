import type { MetadataRoute } from "next";
import { blogPosts } from "@/data/blog";
import { landingPages } from "@/data/pages";
import { translatedPath, translatedPosts } from "@/data/translations";
import { searchOrigin } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  if (process.env.APP_ENV === "sandbox") return [];
  const updated = new Date("2026-12-23");
  return [
    { url: `${searchOrigin}/`, lastModified: updated, changeFrequency: "weekly", priority: 1 },
    { url: `${searchOrigin}/blog/`, lastModified: updated, changeFrequency: "weekly", priority: 0.8 },
    ...landingPages.map((page) => ({
      url: `${searchOrigin}/${page.slug}/`,
      lastModified: updated,
      changeFrequency: "monthly" as const,
      priority: page.priority
    })),
    ...blogPosts.map((post) => ({
      url: `${searchOrigin}/blog/${post.slug}/`,
      lastModified: new Date(post.dateModified),
      changeFrequency: "monthly" as const,
      priority: 0.7
    })),
    ...translatedPosts.map((post) => ({
      url: `${searchOrigin}${translatedPath(post)}`,
      lastModified: new Date(post.dateModified),
      changeFrequency: "monthly" as const,
      priority: 0.7
    }))
  ];
}
