import { PLATE_MYR, PRICE_MYR, STATUS_LABELS, ORDER_STATUSES } from "@/lib/domain";
const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "60107607333";
export const site = {
  name: "eplate.my",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://eplate.my",
  whatsappNumber,
  whatsappDisplay: whatsappNumber.replace(/^60(\d{2})(\d{3,4})(\d{4})$/, "0$1-$2\u00a0$3"),
  workshop: {
    name: "One Auto Motoring Sdn. Bhd.",
    label: "eplate.my at One Auto Motoring Sdn. Bhd.",
    address: "34, Jalan Permas 9/7, Permas Jaya, 81750 Johor Bahru, Johor",
    mapUrl: "https://maps.app.goo.gl/BHhva4J4mbhUKzDeA",
    hours: "Mon-Fri 9am-6pm, Sat 9am-1pm, closed Sunday"
  },
  pricing: {
    packagePrice: PRICE_MYR,
    officialPlatePrice: PLATE_MYR,
    currency: "MYR"
  },
  bank: {
    name: process.env.NEXT_PUBLIC_BANK_NAME || "Bank details will be provided after order review",
    accountName: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NAME || "ePlate.my",
    accountNumber: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NUMBER || "Pending setup"
  }
};

/** Opens a WhatsApp chat with the workshop, optionally with a message ready to send. */
export const whatsappLink = (message = "") => `https://wa.me/${site.whatsappNumber}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

export const statusLabels: Record<string, string> = STATUS_LABELS;
export const orderStatuses: readonly string[] = ORDER_STATUSES;
