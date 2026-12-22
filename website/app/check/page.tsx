import type { Metadata } from "next";
import { readSession } from "@/lib/session";
import { OrderApp } from "../order/OrderApp";

export const metadata: Metadata = {
  title: "Check your order | eplate.my",
  description: "Enter your plate number to get a link to your JPJePlate order by email.",
  alternates: { canonical: "/check/" },
  robots: { index: false, follow: true }
};

export const dynamic = "force-dynamic";

export default async function CheckPage() {
  return <OrderApp known={Boolean(await readSession())} returning duitnowQr={process.env.TOYYIBPAY_DUITNOW_QR === "true"} />;
}
