"use client";
import { useState } from "react";
import { GuideCards } from "@/components/Guides";
import type { BlogPost } from "@/data/blog";

export function GuideList({ posts }: { posts: BlogPost[] }) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All");
  const topics = ["All", ...new Set(posts.map((post) => post.category))];
  const text = query.trim().toLowerCase();
  const matches = posts.filter((post) => (topic === "All" || post.category === topic) && `${post.title} ${post.summary} ${post.answer} ${post.category}`.toLowerCase().includes(text));
  return (
    <>
      <div className="tools">
        <div style={{ maxWidth: 480 }}><label className="l" htmlFor="guide-search">Search guides</label><input className="gq" id="guide-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <div className="chips" role="group" aria-label="Topic">{topics.map((name) => <button type="button" key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>{name}</button>)}</div>
      </div>
      <p role="status" className="mute" style={{ margin: "22px 0 -14px" }}>{matches.length} {matches.length === 1 ? "guide" : "guides"}</p>
      {matches.length ? <GuideCards posts={matches} /> : <p style={{ marginTop: 40 }}>No guide matches that. Try a shorter word, or choose All.</p>}
    </>
  );
}
