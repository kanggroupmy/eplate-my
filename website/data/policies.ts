/**
 * Facts only the owner can supply for the privacy and refund pages. Do not guess any of them.
 * While one is null, its page shows "To be confirmed" in previews, returns 404 on the live site and stays out of the footer.
 */
export type Policy = Record<string, string | null>;

export const privacyFacts = {
  effectiveDate: null,
  contact: null,
  idRetention: null,
  geranRetention: null,
  recordRetention: null
} satisfies Policy as Policy;

export const refundFacts = {
  effectiveDate: null,
  contact: null,
  beforeSubmission: null,
  afterSubmission: null,
  failedCheck: null,
  refundTime: null
} satisfies Policy as Policy;

export const isConfirmed = (policy: Policy) => Object.values(policy).every(Boolean);
/** Unfinished policies must never reach customers, even if this code is merged. */
export const isVisible = (policy: Policy) => isConfirmed(policy) || process.env.VERCEL_ENV !== "production";
