import Link from "next/link";
import type { BlogPost } from "@/data/blog";
import { site } from "@/data/site";

export function GuideCards({ posts }: { posts: BlogPost[] }) {
  return <ul className="gl">{posts.map((post) => <li key={post.slug}><Link href={`/blog/${post.slug}/`}><h3>{post.title}</h3><p>{post.summary}</p><span className="go">{post.category}</span></Link></li>)}</ul>;
}
export function OrderButtons() {
  return <div className="row" style={{ marginTop: 34 }}><Link className="btn" href="/order/">Order my plate</Link><a className="btn alt" href={`tel:${site.phone}`}>Call {site.phoneDisplay}</a></div>;
}
