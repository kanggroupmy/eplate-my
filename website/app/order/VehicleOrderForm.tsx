"use client";
import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { isConfirmed, privacyFacts, refundFacts } from "@/data/policies";
import { site } from "@/data/site";
import { checkIdNumber, checkPlate, cleanId, cleanPlate, MAX_GERAN_BYTES } from "@/lib/details";
import { formatMYR, RECHECK_FEE_MYR } from "@/lib/domain";
import { normalizeMalaysianPhone } from "@/lib/format";
import { VEHICLE_BRANDS, FITMENT_KEY } from "@/lib/order-options";

export type OrderDetails = { id: string; vehicle_registration: string; vehicle_brand: string; registration_date?: string; owner_name: string; owner_phone: string; owner_id_number?: string; geran_type?: string | null };
const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
export const longDate = (value?: string) => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-MY", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) : "";
/** 901010-10-1010 is easier to compare with a card than twelve digits in a row. */
export const readableId = (value = "") => cleanId(value).replace(/^(\d{6})(\d{2})(\d{4})$/, "$1-$2-$3");

const checkPhone = (value: string) => { try { normalizeMalaysianPhone(value); return ""; } catch { return "Enter a Malaysian mobile number, such as 012-345 6789."; } };
type Values = Record<string, string>;
/** What is wrong with each field, given everything typed so far. */
function problems(values: Values): Values {
  const plate = values.vehicle_registration || "", id = values.owner_id_number || "";
  return {
    vehicle_registration: checkPlate(plate),
    plate_again: cleanPlate(values.plate_again || "") === cleanPlate(plate) ? "" : "The two plate numbers are different.",
    owner_id_number: checkIdNumber(id),
    id_again: cleanId(values.id_again || "") === cleanId(id) ? "" : "The two IC or SSM numbers are different.",
    owner_phone: checkPhone(values.owner_phone || "")
  };
}

/** Phone photos are often over 4 MB. Redraw them smaller, still sharp enough to read. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_GERAN_BYTES) throw new Error("That PDF is over 4 MB. Take a photo of your geran instead.");
    return file;
  }
  const picture = await createImageBitmap(file).catch(() => { throw new Error("We can’t open that picture. Take a new photo, or use a JPG, PNG or PDF."); });
  if (Math.max(picture.width, picture.height) < 800) throw new Error("That picture is too small to read. Take a new photo of the whole geran.");
  const scale = Math.min(1, 2400 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!result || result.size > MAX_GERAN_BYTES) throw new Error("We can’t use that picture. Please take a new photo.");
  return result;
}

/* The same details the JPJePlate dealer portal asks for, so staff can compare them with the geran and copy them across. */
export function VehicleOrderForm({ order, busy, button, save }: { order?: OrderDetails; busy: boolean; button: string; save: (data: Record<string, unknown>, geran: Blob | null) => void }) {
  const [shown, setShown] = useState<Values>({});
  const [geran, setGeran] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [geranProblem, setGeranProblem] = useState("");
  const [review, setReview] = useState<Values | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const read = (form: HTMLFormElement) => Object.fromEntries([...new FormData(form)].filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  /* Say what is wrong when they leave a field, and clear it as soon as it is right. */
  const look = (event: FormEvent<HTMLFormElement>, left: boolean) => {
    const { name, value } = event.target as unknown as HTMLInputElement, found = problems(read(event.currentTarget));
    if (!(name in found)) return;
    setShown((current) => {
      const next = Object.fromEntries(Object.keys(current).map((key) => [key, current[key] && found[key]]));
      return left && value ? { ...next, [name]: found[name] } : next;
    });
  };
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget, file = input.files?.[0];
    if (!file) return;
    setGeranProblem("");
    try { const ready = await prepare(file); setGeran(ready); setPreview(ready.type === "application/pdf" ? "" : URL.createObjectURL(ready)); }
    catch (error) { setGeran(null); setPreview(""); input.value = ""; setGeranProblem(error instanceof Error ? error.message : "Please choose another file."); }
  }
  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, values = read(form), found = problems(values);
    setShown(found);
    const first = Object.keys(found).find((name) => found[name]);
    if (first) { (form.elements.namedItem(first) as HTMLElement).focus(); return; }
    if (!geran && !order?.geran_type) { setGeranProblem("Add a photo of your geran."); (form.elements.namedItem("geran") as HTMLElement).focus(); return; }
    setReview(values); window.scrollTo({ top: 0 });
  }
  const problem = (name: string) => shown[name] ? <span className="field-error" role="alert">{shown[name]}</span> : null;
  const bad = (name: string) => shown[name] ? true : undefined;
  const again = { onPaste: (event: React.ClipboardEvent) => event.preventDefault(), autoComplete: "off", required: true, maxLength: 20 };
  const picture = preview || (!geran && order?.geran_type && order.geran_type !== "application/pdf" ? `/api/operations/geran/?id=${order.id}` : "");

  return <>
    {review ? <form onSubmit={(event) => { event.preventDefault(); save({ ...review, details_confirmed: true, fee_agreed: true, no_change_of_mind: true }, geran); }}>
      <h3>Check each line against your geran</h3>
      <p>JPJ rejects the order if one letter or number is wrong.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private photo that must not pass through the image optimiser */}
      {picture ? <img className="geran" src={picture} alt="Your geran" /> : <p className="small">Your geran PDF is attached. Open it to compare.</p>}
      <Facts rows={[["Plate number", review.vehicle_registration.toUpperCase()], ["Brand", review.vehicle_brand], ["Registration date", longDate(review.registration_date)], ["Owner", review.owner_name], ["IC or SSM number", readableId(review.owner_id_number)], ["Mobile", review.owner_phone]]} />
      <label className="tick"><input type="checkbox" required /> Every line matches my geran, and my electric or hydrogen car is already registered and on the road.</label>
      <label className="tick"><input type="checkbox" required /> If JPJ’s check fails because of a detail I gave, I agree to pay eplate.my a {formatMYR(RECHECK_FEE_MYR)} recheck fee before you try again.</label>
      <label className="tick"><input type="checkbox" required /> Once I pay, I can’t cancel or get a refund because I changed my mind.</label>
      <p className="buttons"><button className="btn" disabled={busy}>{button}</button> <button className="btn-light" type="button" disabled={busy} onClick={() => setReview(null)}>Change something</button></p>
    </form> : null}
    <form hidden={!!review} onSubmit={next} onBlur={(event) => look(event, true)} onInput={(event) => look(event, false)}>
      <input type="hidden" name="workshop_key" value={FITMENT_KEY} />
      <p>Have your vehicle grant (geran or VOC) with you, and copy each detail exactly as it is printed.</p>
      <label className="field">Photo or PDF of your geran<input name="geran" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => void choose(event)} aria-invalid={geranProblem ? true : undefined} />
        <span className="hint">{order?.geran_type && !geran ? "We have your geran. Choose a file only if you want to replace it." : "Show the whole page, flat and in good light. We check it against your details before we order. Only you and our staff can see it."}</span>
        {geranProblem ? <span className="field-error" role="alert">{geranProblem}</span> : null}</label>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview ? <><img className="geran" src={preview} alt="The geran photo you chose" /><p className="small">Can you read every word? If not, take a new photo.</p></> : null}
      <div className="form-grid">
        <label className="field">Plate number<input name="vehicle_registration" defaultValue={order?.vehicle_registration} placeholder="JB 1234" autoCapitalize="characters" autoComplete="off" required maxLength={20} aria-invalid={bad("vehicle_registration")} />{problem("vehicle_registration")}</label>
        <label className="field">Plate number again<input name="plate_again" defaultValue={order?.vehicle_registration} autoCapitalize="characters" {...again} aria-invalid={bad("plate_again")} />{problem("plate_again")}</label>
        <label className="field">Car brand<select name="vehicle_brand" defaultValue={order?.vehicle_brand || ""} required><option value="" disabled>Choose a brand</option>{VEHICLE_BRANDS.map((brand) => <option key={brand}>{brand}</option>)}</select></label>
        <label className="field">Registration date<input name="registration_date" type="date" defaultValue={order?.registration_date} min="1990-01-01" max={today()} required /><span className="hint">The date on the geran, not the day you bought the car.</span></label>
        <label className="field">Owner’s full name<input name="owner_name" defaultValue={order?.owner_name} placeholder="Exactly as on the geran" autoComplete="off" required minLength={2} maxLength={150} /></label>
        <label className="field">Owner’s mobile number<input name="owner_phone" type="tel" defaultValue={order?.owner_phone} placeholder="012-345 6789" autoComplete="tel" required maxLength={20} aria-invalid={bad("owner_phone")} />{problem("owner_phone")}</label>
        <label className="field">Owner’s IC or SSM number<input name="owner_id_number" defaultValue={order?.owner_id_number} placeholder="901010-10-1010" autoComplete="off" required maxLength={20} aria-invalid={bad("owner_id_number")} />{problem("owner_id_number")}</label>
        <label className="field">IC or SSM number again<input name="id_again" defaultValue={order?.owner_id_number} {...again} aria-invalid={bad("id_again")} />{problem("id_again")}</label>
      </div>
      <p><b>Fitting at</b> {site.workshop.name}, {site.workshop.address}</p>
      {isConfirmed(privacyFacts) && isConfirmed(refundFacts) ? <p className="small">See our <Link href="/privacy/" target="_blank">privacy policy</Link> and <Link href="/refunds/" target="_blank">refund rules</Link>.</p> : null}
      <p><button className="btn" disabled={busy}>Check my details</button></p>
    </form>
  </>;
}

export function Facts({ rows }: { rows: (string | undefined)[][] }) {
  return <dl className="facts">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
