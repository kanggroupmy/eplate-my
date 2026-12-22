import { isConfirmed, isVisible, privacyFacts, refundFacts } from "@/data/policies";
import * as privacy from "./Privacy";
import * as refunds from "./Refunds";

const all = [
  { slug: "privacy", facts: privacyFacts, title: privacy.title, description: privacy.description, Page: privacy.PrivacyPage },
  { slug: "refunds", facts: refundFacts, title: refunds.title, description: refunds.description, Page: refunds.RefundsPage }
];
/** Pages with facts still missing are left out on the live site, so their address is a 404 there. */
export const policies = all.filter(({ facts }) => isVisible(facts)).map((policy) => ({ ...policy, draft: !isConfirmed(policy.facts) }));
export const getPolicy = (slug: string) => policies.find((policy) => policy.slug === slug);
