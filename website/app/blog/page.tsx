import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { blogPosts } from "@/data/blog";
import { pageMetadata } from "@/lib/seo";
import { GuideList } from "./GuideList";

export const metadata: Metadata = pageMetadata(
  "JPJePlate Guides Malaysia | eplate.my",
  "Plain guides to JPJePlate prices, documents, timing, security features and rules for drivers in Johor and across Malaysia.",
  "/blog/"
);

export default function BlogIndex() {
  return (
    <main className="in page">
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Guides", path: "/blog/" }]} />
      <h1>JPJePlate guides</h1>
      <p className="lead">Short answers before you order, and help after fitting.</p>
      <GuideList posts={blogPosts} />
    </main>
  );
}
