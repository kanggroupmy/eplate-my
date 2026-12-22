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
      <h2>After you pay, before we submit your order</h2>
      <p><Fact value={facts.beforeSubmission} need="full refund, or a fee?" /></p>
      <h2>After we submit your order</h2>
      <p><Fact value={facts.afterSubmission} need="is any refund possible once the plates are being made?" /></p>
      <h2>If JPJ’s check fails</h2>
      <p>For example, a detail is wrong or your car can’t use JPJePlate. We ask you to fix wrong details first.</p>
      <p>We compare your details with your geran before we send them. If the check still fails because of a detail you gave, we charge a {formatMYR(RECHECK_FEE_MYR)} recheck fee before we try again. This is our own fee, not a JPJ charge. If the mistake is ours, you pay nothing.</p>
      <p><Fact value={facts.failedCheck} need="if your car can’t use JPJePlate, full refund or less a fee?" /></p>
      <h2>If there is a problem after fitting</h2>
      <p>Send us a photo. We will arrange a follow-up visit or replacement at no extra charge.</p>
      <h2>How refunds are paid</h2>
      <p><Fact value={facts.refundTime} need="how the money is returned and in how many working days" /></p>
      <h2>Contact us</h2>
      <p><Fact value={facts.contact} need="email and phone for cancellations and refunds" /></p>
    </PolicyPage>
  );
}
