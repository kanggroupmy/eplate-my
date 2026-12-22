import type { Metadata } from "next";
import { SendGeran } from "./SendGeran";

export const metadata: Metadata = {
  title: "Upload your VOC (Geran) | eplate.my",
  description: "Upload your VOC (Geran) to start your JPJePlate order.",
  alternates: { canonical: "/order/geran/" },
  robots: { index: false, follow: false }
};
export const dynamic = "force-dynamic";

export default async function GeranPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  return <SendGeran id={(await searchParams).order || ""} />;
}
