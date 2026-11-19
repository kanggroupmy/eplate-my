import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { searchOrigin } from "@/lib/seo";

type Crumb = { name: string; path: string };
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: `${searchOrigin}${item.path}` })) }} />
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol>{items.map((item, index) => <li key={item.path}>{index === items.length - 1 ? <span aria-current="page">{item.name}</span> : <Link href={item.path}>{item.name}</Link>}</li>)}</ol>
    </nav>
  </>;
}
