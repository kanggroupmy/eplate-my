import type { Metadata } from "next";
import load from "next/dynamic";
import { PRICE_MYR } from "@/lib/domain";

const OrderApp = load(() => import("./OrderApp").then((module) => module.OrderApp));
const WhatsAppOrder = load(() => import("./WhatsAppOrder").then((module) => module.WhatsAppOrder));

export const metadata: Metadata = {
  title: "Order your JPJePlate | eplate.my",
  description: `Order a JPJePlate for your electric car in three short steps. RM${PRICE_MYR} per car, installed in Johor Bahru.`,
  alternates: { canonical: "/order/" },
  robots: { index: false, follow: true }
};

export const dynamic = "force-dynamic";

/*
 * Set ONLINE_ORDERS_ENABLED=true to switch new customers to the account-based order system, once database, sign-in email,
 * payment and notification acceptance is complete (docs/HANDOFF.md). Links to an existing order and sign-in returns always use it.
 */
export default async function OrderPage({ searchParams }: { searchParams: Promise<{ order?: string; auth_error?: string; account?: string }> }) {
  const query = await searchParams;
  const initialId = /^[a-f0-9-]{36}$/i.test(query.order || "") ? query.order! : "";
  if (process.env.ONLINE_ORDERS_ENABLED !== "true" && !initialId && !query.auth_error && !query.account) return <WhatsAppOrder />;
  return (
    <main className="section">
      <h1>Order your JPJePlate</h1>
      <p>Sign in by email, add your car details, pay online and follow your order.</p>
      <OrderApp initialId={initialId} duitnowQr={process.env.TOYYIBPAY_DUITNOW_QR === "true"} />
    </main>
  );
}
