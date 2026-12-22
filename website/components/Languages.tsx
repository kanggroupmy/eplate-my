import Link from "next/link";
import { LANGUAGES, versions, type Language, type Topic } from "@/data/translations";

/** Links to the same page in the other languages. */
export function Languages({ topic, current, label = "Language" }: { topic: Topic; current: Language; label?: string }) {
  const paths = versions(topic);
  return (
    <nav className="langs" aria-label={label}>
      {(Object.keys(LANGUAGES) as Language[]).map((language) => language === current
        ? <span key={language} aria-current="true">{LANGUAGES[language].name}</span>
        : <Link key={language} href={paths[language]} hrefLang={LANGUAGES[language].tag} lang={LANGUAGES[language].tag}>{LANGUAGES[language].name}</Link>)}
    </nav>
  );
}
