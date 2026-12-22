import { Fact, PolicyPage } from "@/components/PolicyPage";
import { privacyFacts as facts } from "@/data/policies";
import { site } from "@/data/site";
import { KEEP_MONTHS } from "@/lib/partners";

export const title = "Privacy policy";
export const description = "What eplate.my collects when you order a JPJePlate, why we need it, who sees it and how long we keep it.";

export function PrivacyPage() {
  return (
    <PolicyPage policy={facts} title={title} path="/privacy/">
      <p>eplate.my is run by {site.workshop.name}, {site.workshop.address}. This page explains what we do with your personal data when you order from us online.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Your email address.</li>
        <li>Your name.</li>
        <li>The car owner’s name, mobile number, and IC or company (SSM) number.</li>
        <li>The car’s plate number, brand and registration date.</li>
        <li>A photo or PDF of the VOC (Geran), to check your details before we order.</li>
        <li>Your order, payment status, invoice and fitting times. You enter your bank details with the payment provider, not with us.</li>
        <li>Records of sign-ins and changes to your order, to help stop misuse.</li>
      </ul>
      <h2>Why we need it</h2>
      <ul>
        <li>To check that your car can use JPJePlate and that the order matches its owner.</li>
        <li>To order your plates, take payment, book your fitting and send you updates.</li>
        <li>To issue invoices, keep business records and deal with problems.</li>
      </ul>
      <p>We need these details to take an online order. Without them, we can’t submit it.</p>
      <h2>Who receives it</h2>
      <ul>
        <li>Our staff and installers, for the work they do on your order. Installers do not see your IC or SSM number or your VOC (Geran).</li>
        <li>The JPJePlate system, which checks your details with JPJ and makes your plates. We also upload proof of fitting there.</li>
        <li>ToyyibPay, to take your payment.</li>
        <li>Companies that run our website, database and email: Vercel, Cloudflare and Resend. They may handle your data outside Malaysia.</li>
        <li>Authorities, when the law requires it.</li>
      </ul>
      <h2>How long we keep it</h2>
      <ul>
        <li>IC and SSM numbers: <Fact value={facts.idRetention} need="how long after fitting these are deleted" /></li>
        <li>VOC (Geran) photos: <Fact value={facts.geranRetention} need="how long after fitting these are deleted" /></li>
        <li>Orders, invoices and payment records: <Fact value={facts.recordRetention} need="how long these are kept" /></li>
      </ul>
      <h2>If you apply to be a partner</h2>
      <p>We collect your workshop’s name, area and SSM number, your name, mobile number and email, and your answers on the form. We use them only to contact you about fitting for eplate.my. We delete them {KEEP_MONTHS} months after you apply, or sooner if you ask.</p>
      <h2>How we protect it</h2>
      <p>We do not ask for a copy of your IC. Only you and authorised staff can see your VOC (Geran).</p>
      <h2>Cookies</h2>
      <p>We use one cookie to keep you signed in. We do not use advertising cookies.</p>
      <h2>Your choices</h2>
      <p>You can ask to see or correct your personal data, limit how we use it, or withdraw your consent. If you withdraw consent before your order is finished, we may not be able to complete it.</p>
      <h2>Contact us</h2>
      <p><Fact value={facts.contact} need="name or role, email and phone for privacy requests" /></p>
    </PolicyPage>
  );
}
