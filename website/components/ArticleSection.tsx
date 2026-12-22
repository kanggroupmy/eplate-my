import Link from "next/link";

export type SectionTable = { head: string[]; rows: string[][] };

export function DataTable({ table }: { table: SectionTable }) {
  return <table><thead><tr>{table.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead><tbody>{table.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody></table>;
}
/** The text, list, table and link inside one section of a guide or landing page. */
export function SectionBody({ section }: { section: { body: string; bullets?: string[]; table?: SectionTable; link?: { href: string; label: string } } }) {
  const { body, bullets, table, link } = section;
  return <>
    <p>{body}</p>
    {bullets ? <ul>{bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
    {table ? <DataTable table={table} /> : null}
    {link ? <p>{link.href.startsWith("/") ? <Link href={link.href}>{link.label}</Link> : <a href={link.href} target="_blank" rel="noopener">{link.label}</a>}</p> : null}
  </>;
}
