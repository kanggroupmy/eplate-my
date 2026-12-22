import { TranslatedArticle, translatedMetadata, translatedParams } from "@/components/TranslatedArticle";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => translatedParams("ms");
export const generateMetadata = async ({ params }: Props) => translatedMetadata("ms", (await params).slug);

export default async function Page({ params }: Props) {
  return <TranslatedArticle language="ms" slug={(await params).slug} />;
}
