"use client";
import Link from "next/link";
import { isConfirmed, privacyFacts, refundFacts } from "@/data/policies";
import { site } from "@/data/site";
import { VEHICLE_BRANDS, FITMENT_KEY } from "@/lib/order-options";

export type OrderDetails = { vehicle_registration: string; vehicle_brand: string; registration_date?: string; owner_name: string; owner_phone: string; owner_id_number?: string };
const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

/* The same details the JPJePlate dealer portal asks for, so staff can copy them across. */
export function VehicleOrderForm({ order, busy, button, save }: { order?: OrderDetails; busy: boolean; button: string; save: (data: Record<string, unknown>) => void }) {
  return <form onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save({ ...Object.fromEntries(form), details_confirmed: form.get("details_confirmed") === "on" });
  }}>
    <input type="hidden" name="workshop_key" value={FITMENT_KEY} />
    <p>Copy these exactly from your vehicle grant (VOC). JPJ checks them before your plates are made.</p>
    <div className="form-grid">
      <label className="field">Plate number<input name="vehicle_registration" defaultValue={order?.vehicle_registration} autoCapitalize="characters" autoComplete="off" required maxLength={20} /></label>
      <label className="field">Car brand<select name="vehicle_brand" defaultValue={order?.vehicle_brand || ""} required><option value="" disabled>Choose a brand</option>{VEHICLE_BRANDS.map((brand) => <option key={brand}>{brand}</option>)}</select></label>
      <label className="field">Registration date<input name="registration_date" type="date" defaultValue={order?.registration_date} min="1990-01-01" max={today()} required /></label>
      <label className="field">Owner’s full name<input name="owner_name" defaultValue={order?.owner_name} placeholder="As on the IC or company registration" autoComplete="name" required maxLength={150} /></label>
      <label className="field">Owner’s IC or SSM number<input name="owner_id_number" defaultValue={order?.owner_id_number} placeholder="901010101010" autoComplete="off" required maxLength={20} /></label>
      <label className="field">Owner’s mobile number<input name="owner_phone" type="tel" defaultValue={order?.owner_phone} placeholder="012-345 6789" autoComplete="tel" required maxLength={20} /></label>
    </div>
    <p><b>Fitting at</b> {site.workshop.name}, {site.workshop.address}</p>
    <label><input name="details_confirmed" type="checkbox" required /> My details match my grant, and my battery-electric or hydrogen car is already registered and on the road.</label>
    {isConfirmed(privacyFacts) && isConfirmed(refundFacts) ? <p className="small">See our <Link href="/privacy/" target="_blank">privacy policy</Link> and <Link href="/refunds/" target="_blank">refund rules</Link>.</p> : null}
    <p><button className="btn" disabled={busy}>{button}</button></p>
  </form>;
}
