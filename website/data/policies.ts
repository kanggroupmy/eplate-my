/**
 * Facts only the owner can supply for the privacy and refund pages. Approved by the owner on 22 December 2026; ask before changing any.
 * The deletion periods are carried out by apps/data-api/src/index.ts. Keep the two the same.
 * While one is null, its page shows "To be confirmed" in previews, returns 404 on the live site and stays out of the footer.
 */
export type Policy = Record<string, string | null>;

const effectiveDate = "In effect from 22 December 2026";
/* The only place the number is shown. The 2024 online trade rules ask sellers for an email address and a phone number. */
const contact = "One Auto Motoring Sdn. Bhd., WhatsApp 010-760 7333, email 1automotoring@gmail.com";

export const privacyFacts = {
  effectiveDate,
  contact,
  idRetention: "deleted 90 days after your order is fitted, cancelled or left unpaid.",
  geranRetention: "deleted 30 days after your order is fitted, cancelled or left unpaid.",
  recordRetention: "kept for 7 years."
} satisfies Policy as Policy;

export const refundFacts = {
  effectiveDate,
  contact,
  cannotSupply: "If your car can’t use JPJePlate, we can’t supply your plates, or the mistake is ours, we refund you in full.",
  refundTime: "We refund by bank transfer within 7 working days."
} satisfies Policy as Policy;

export const isConfirmed = (policy: Policy) => Object.values(policy).every(Boolean);
/** Unfinished policies must never reach customers, even if this code is merged. */
export const isVisible = (policy: Policy) => isConfirmed(policy) || process.env.VERCEL_ENV !== "production";
