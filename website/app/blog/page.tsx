import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { blogPosts } from "@/data/blog";

export const metadata: Metadata = pageMetadata(
  "JPJePlate Malaysia Guides | ePlate.my Blog",
  "JPJePlate guides covering price, documents, vehicle eligibility and installation in Johor Bahru. Find workshop details and prepare before ordering.",
  "/blog/"
);

export default function BlogIndex() {
  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <div className="eyebrow">Guides</div>
          <h1>JPJePlate news and guides for Malaysian drivers</h1>
          <p className="hero-copy">Clear updates on the JPJePlate rollout, pricing, documents, eligibility and installation in Johor Bahru.</p>
        </div>
      </header>
      <main className="section">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "JPJePlate guides", path: "/blog/" }]} />
        <div className="grid two">
          {blogPosts.map((post) => (
            <Link className="card" href={`/blog/${post.slug}/`} key={post.slug}>
              <div className="eyebrow">{post.category}</div>
              <h2>{post.title}</h2>
              <p className="muted">{post.description}</p>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
