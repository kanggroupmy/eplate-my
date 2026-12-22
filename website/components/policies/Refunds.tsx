import { Fact, PolicyPage } from "@/components/PolicyPage";
import { refundFacts as facts } from "@/data/policies";
import { formatMYR, PRICE_MYR, RECHECK_FEE_MYR } from "@/lib/domain";

export const title = "Cancellations and refunds";
export const description = "When you can cancel a JPJePlate order with eplate.my, what we refund and how long it takes.";

export function RefundsPage() {
  return (
    <PolicyPage policy={facts} title={title} path="/refunds/">
      <p>This page covers the {formatMYR(PRICE_MYR)} package you order and pay for on eplate.my.</p>
      <h2>Before you pay</h2>
      <p>You can cancel on your order page at no cost.</p>
      <h2>After you pay</h2>
      <p>You can’t cancel or get a refund because you changed your mind. Your plates are made for your car and number only.</p>
      <h2>If we can’t supply your plates</h2>
      <p><Fact value={facts.cannotSupply} need="your car can’t use JPJePlate, or the fault is ours: full refund?" /></p>
      <h2>If you never send your VOC (Geran)</h2>
      <p>You can pay first and upload your VOC (Geran) later. We can’t order your plates without it, so we remind you by email and then call you. If we still don’t have it 30 days after you paid, we cancel your order and refund you in full.</p>
      <h2>If JPJ’s check fails</h2>
      <p>If a detail is wrong, we ask you to fix it.</p>
      <p>We compare your details with your VOC (Geran) before we send them. If the check still fails because of a detail you gave, we charge a {formatMYR(RECHECK_FEE_MYR)} recheck fee before we try again. This is our own fee, not a JPJ charge. If the mistake is ours, you pay nothing.</p>
      <h2>If there is a problem after fitting</h2>
      <p>Send us a photo. We will arrange a follow-up visit or replacement at no extra charge.</p>
      <h2>How refunds are paid</h2>
      <p><Fact value={facts.refundTime} need="how the money is returned and in how many working days" /></p>
      <h2>Contact us</h2>
      <p><Fact value={facts.contact} need="email and phone for cancellations and refunds" /></p>
    </PolicyPage>
  );
}
