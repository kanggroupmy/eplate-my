import { TranslatedArticle, translatedMetadata, translatedParams } from "@/components/TranslatedArticle";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => translatedParams("zh");
export const generateMetadata = async ({ params }: Props) => translatedMetadata("zh", (await params).slug);

export default async function Page({ params }: Props) {
  return <TranslatedArticle language="zh" slug={(await params).slug} />;
}
