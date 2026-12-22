import type { Metadata } from "next";
import { readSession } from "@/lib/session";
import { OrderApp } from "./OrderApp";
import { PRICE_MYR } from "@/lib/domain";

export const metadata: Metadata = {
  title: "Order your JPJePlate | eplate.my",
  description: `Order a JPJePlate for your electric car online. RM${PRICE_MYR} per car, installed in Johor Bahru.`,
  alternates: { canonical: "/order/" },
  robots: { index: false, follow: true }
};

export const dynamic = "force-dynamic";

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ order?: string; account?: string }> }) {
  const query = await searchParams;
  const initialId = /^[a-f0-9-]{36}$/i.test(query.order || "") ? query.order! : "";
  return <OrderApp known={Boolean(await readSession())} initialId={initialId} returning={Boolean(initialId || query.account)} duitnowQr={process.env.TOYYIBPAY_DUITNOW_QR === "true"} />;
}
