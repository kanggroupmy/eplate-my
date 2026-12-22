import { PLATE_MYR, PRICE_MYR, STATUS_LABELS, ORDER_STATUSES } from "@/lib/domain";
export const site = {
  name: "eplate.my",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://eplate.my",
  phone: "+60107607333",
  phoneDisplay: "010-760\u00a07333",
  email: "1automotoring@gmail.com",
  workshop: {
    name: "One Auto Motoring Sdn. Bhd.",
    /* SSM: new number, then the old one. */
    registration: "202101004424 (1404723-X)",
    label: "eplate.my at One Auto Motoring Sdn. Bhd.",
    address: "34, Jalan Permas 9/7, Permas Jaya, 81750 Johor Bahru, Johor",
    mapUrl: "https://maps.app.goo.gl/BHhva4J4mbhUKzDeA",
    /* JPJ lists One Auto Motoring Sdn Bhd, Permas Jaya here (search "One Auto"). Checked 22 December 2026. */
    jpjListUrl: "https://jpjeplate.jpj.gov.my/authorized-installers/",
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

export const statusLabels: Record<string, string> = STATUS_LABELS;
export const orderStatuses: readonly string[] = ORDER_STATUSES;
