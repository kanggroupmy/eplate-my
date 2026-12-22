"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { setPlateNumber, usePlateNumber, prettyNumber } from "@/components/plate/number";
import { isConfirmed, privacyFacts, refundFacts } from "@/data/policies";
import { site } from "@/data/site";
import { checkIdNumber, checkPlate, cleanId, cleanPlate, MAX_GERAN_BYTES } from "@/lib/details";
import { formatMYR, ITEMS, itemTitle, itemWords, RECHECK_FEE_MYR, type Item } from "@/lib/domain";
import { normalizeMalaysianPhone } from "@/lib/format";
import { VEHICLE_BRANDS, FITMENT_KEY } from "@/lib/order-options";
import { ItemPicker } from "./ItemPicker";
import { Go, OrderShell, Summary } from "./OrderShell";
import { readVoc, warmUp, type VocField, type VocReading } from "./readVoc";

export type OrderDetails = { id: string; vehicle_registration: string; vehicle_brand: string; registration_date?: string; owner_name: string; owner_phone: string; owner_id_number?: string; geran_type?: string | null; hidden?: boolean; item: Item; package_price: number };
const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
export const longDate = (value?: string) => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-MY", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) : "";

const checkPhone = (value: string) => { try { normalizeMalaysianPhone(value); return ""; } catch { return "Enter a Malaysian mobile number, such as 012-345 6789."; } };
type Values = Record<string, string>;
/** What is wrong with each field, given everything typed so far. */
function problems(values: Values, keepPhone = false): Values {
  const plate = values.vehicle_registration || "", id = values.owner_id_number || "";
  return {
    vehicle_registration: checkPlate(plate),
    vehicle_brand: values.vehicle_brand ? "" : "Choose your car brand.",
    registration_date: !values.registration_date ? "Enter the registration date." : values.registration_date > today() || values.registration_date < "1990" ? "Check the date. We can only order for cars already on the road." : "",
    owner_name: values.owner_name.trim().length > 1 ? "" : "Enter the owner’s full name.",
    plate_again: cleanPlate(values.plate_again || "") === cleanPlate(plate) ? "" : "The two plate numbers are different.",
    owner_id_number: checkIdNumber(id),
    id_again: cleanId(values.id_again || "") === cleanId(id) ? "" : "The two IC or SSM numbers are different.",
    owner_phone: keepPhone && !values.owner_phone ? "" : checkPhone(values.owner_phone || "")
  };
}

/** Phone photos are often over 4 MB. Redraw them smaller, still sharp enough to read. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_GERAN_BYTES) throw new Error("That PDF is over 4 MB. Take a photo of your VOC (Geran) instead.");
    return file;
  }
  const picture = await createImageBitmap(file).catch(() => { throw new Error("We can’t open that picture. Take a new photo, or use a JPG, PNG or PDF."); });
  if (Math.max(picture.width, picture.height) < 800) throw new Error("That picture is too small to read. Take a new photo of the whole VOC (Geran).");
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

type Page = "geran" | "car" | "owner" | "plate" | "check";
const TITLES: Record<Page, string> = { geran: "Your VOC (Geran)", car: "Your car", owner: "The owner", plate: "Your plate and phone", check: "Check and pay" };
const FIELDS: Record<Page, string[]> = { geran: [], car: ["vehicle_registration", "plate_again", "vehicle_brand", "registration_date"], owner: ["owner_name", "owner_id_number", "id_again", "owner_phone"], plate: ["vehicle_registration", "plate_again", "owner_phone"], check: [] };
/** The JPJePlate portal takes these without spaces or hyphens. */
const TIDY = ["owner_id_number", "id_again", "owner_phone"];
/** Typed twice when typed by hand. When read from the VOC, comparing it with the picture is the check instead. */
const AGAIN: Values = { vehicle_registration: "plate_again", owner_id_number: "id_again" };
const same = (value = "") => value.toUpperCase().replace(/[\s-]/g, "");
const COMPARE = "Compare this with the picture of your VOC (Geran), then tick the box.";
/** After this long, let them type instead. */
const READING_MS = 40_000;
const KEEP_FILE = "Show the whole page, flat and in good light, so every word can be read.";

/* The same details the JPJePlate dealer portal asks for, so staff can compare them with the geran and copy them across.
 * `choice` is set while what they are buying can still change: the item to start with, or "" to ask first.
 * `paid` is for details that come after paying. Before that, customers may choose to send the geran later.
 * `before` is how many steps came earlier, `intro` shows above the first step and `after` below every step. */
export function VehicleOrderForm({ order, choice, contact, busy, button, save, paid, before = 0, intro, after, last, title }: { order?: OrderDetails; paid?: boolean; title?: string; choice?: Item | ""; contact?: ReactNode; busy: boolean; button?: string; save: (data: Record<string, unknown>, geran: Blob | null) => void; before?: number; intro?: ReactNode; after?: ReactNode; last?: string }) {
  const typed = usePlateNumber();
  const [step, setStep] = useState(0), [later, setLater] = useState(false), pages: Page[] = later ? ["geran", "plate", "check"] : ["geran", "car", "owner", "check"], page = pages[step];
  const [picked, setPicked] = useState(choice), [picking, setPicking] = useState<"" | "replace" | "all">(choice === "" ? "replace" : "");
  const item = picked || order?.item || "set", price = picked === undefined && order ? order.package_price : ITEMS[item].price;
  const [values, setValues] = useState<Values>(() => ({
    vehicle_registration: order?.vehicle_registration || prettyNumber(typed), plate_again: order?.vehicle_registration || "", vehicle_brand: order?.vehicle_brand || "", registration_date: order?.registration_date || "",
    owner_name: order?.owner_name || "", owner_id_number: cleanId(order?.owner_id_number || ""), id_again: cleanId(order?.owner_id_number || ""), owner_phone: order?.owner_phone || ""
  }));
  const [shown, setShown] = useState<Values>({}), [tidied, setTidied] = useState<Record<string, boolean>>({});
  /* What the phone read from the VOC, and which of it the customer has compared. Changing a value makes it theirs, typed. */
  const [read, setRead] = useState<VocReading>({}), [seen, setSeen] = useState<Record<string, boolean>>({});
  const [reading, setReading] = useState<number | null>(null), [outcome, setOutcome] = useState(""), stopReading = useRef<AbortController | null>(null);
  const wasRead = (name: string, all = values) => Boolean(all[name]) && same(read[name as VocField]?.value) === same(all[name]);
  const check = (all: Values) => {
    const found = problems(all, order?.hidden);
    for (const name of Object.keys(read)) if (wasRead(name, all)) { if (AGAIN[name]) found[AGAIN[name]] = ""; if (!found[name] && !seen[name]) found[name] = COMPARE; }
    return found;
  };
  const [geran, setGeran] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [geranProblem, setGeranProblem] = useState("");
  const ready = Boolean(geran || order?.geran_type);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => stopReading.current?.abort(), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  /* Say what is wrong when they leave a field, and clear it as soon as it is right. */
  const change = (name: string) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const typedValue = event.target.value, value = TIDY.includes(name) ? typedValue.replace(/[\s-]/g, "") : typedValue;
    const next = { ...values, [name]: value };
    if (AGAIN[name] && wasRead(name)) next[AGAIN[name]] = "";
    if (wasRead(name)) setSeen({ ...seen, [name]: false });
    const found = check(next);
    if (value !== typedValue) setTidied({ ...tidied, [name]: true });
    setValues(next);
    setShown(Object.fromEntries(Object.keys(shown).map((key) => [key, shown[key] && found[key]])));
    if (name === "vehicle_registration") setPlateNumber(event.target.value);
  };
  const leave = (name: string) => () => { if (values[name]) setShown({ ...shown, [name]: check(values)[name] }); };
  /** Reads the file on this device and fills in what it is sure of. It never replaces what the customer typed, but shows
   *  the spot on the VOC beside it, so a difference is easy to see. */
  async function fillFrom(file: Blob) {
    stopReading.current?.abort();
    const stop = stopReading.current = new AbortController(), timer = setTimeout(() => stop.abort(), READING_MS);
    /* Details read from an earlier file go when the file does. */
    const kept = { ...values };
    for (const name of Object.keys(read)) if (wasRead(name)) { kept[name] = (order?.[name as VocField]) || ""; if (AGAIN[name]) kept[AGAIN[name]] = kept[name]; }
    setValues(kept); setRead({}); setSeen({}); setShown({}); setOutcome(""); setReading(0);
    const found = await readVoc(file, (part) => { if (!stop.signal.aborted) setReading(part); }, stop.signal);
    clearTimeout(timer);
    if (stopReading.current !== stop) return;
    const used = Object.fromEntries(Object.entries(found).filter(([name]) => !kept[name] || (name === "vehicle_registration" && !kept.plate_again))) as VocReading;
    for (const [name, { value }] of Object.entries(used)) { kept[name] = value; if (AGAIN[name]) kept[AGAIN[name]] = value; }
    if (used.vehicle_registration) setPlateNumber(used.vehicle_registration.value);
    setValues(kept); setRead(found); setReading(null);
    const count = Object.keys(found).length;
    setOutcome(count ? `We read ${count === 1 ? "1 detail" : `${count} details`} from your VOC (Geran). Check each one in the next steps${count < 5 ? ", and type the rest" : ""}.` : stop.signal.aborted ? "Please type your details in the next steps." : "We could not read the details from this file. Please type them in the next steps.");
  }
  const typeInstead = () => stopReading.current?.abort();
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget, file = input.files?.[0];
    if (!file) return;
    setGeranProblem("");
    try { const ready = await prepare(file); setGeran(ready); setPreview(ready.type === "application/pdf" ? "" : URL.createObjectURL(ready)); void fillFrom(ready); }
    catch (error) { setGeran(null); setPreview(""); setGeranProblem(error instanceof Error ? error.message : "Please choose another file."); }
    finally { input.value = ""; }
  }
  function next(event: FormEvent) {
    event.preventDefault();
    if (page === "geran") {
      if (!ready) { setGeranProblem(paid ? "Add a photo of your VOC (Geran)." : "Add a photo of your VOC (Geran), or choose “I’ll upload it later”."); return; }
      setLater(false);
    }
    const found = check(values), first = FIELDS[page].find((name) => found[name]);
    setShown(Object.fromEntries(FIELDS[page].map((name) => [name, found[name]])));
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    else setStep(step + 1);
  }

  const field = (name: string, title: string, hint: string, props: Record<string, unknown> = {}) => {
    const common = { id: `order-${name}`, name, value: values[name], onChange: change(name), onBlur: leave(name), "aria-invalid": Boolean(shown[name]), "aria-describedby": `order-${name}-note` };
    const spot = read[name as VocField], compare = wasRead(name);
    return <div className={`f${shown[name] ? " bad" : ""}`}>
      <label className="l" htmlFor={common.id}>{title}</label>
      {spot ? <figure className="spot"><figcaption>On your VOC (Geran)</figcaption>
        {/* eslint-disable-next-line @next/next/no-img-element -- cut from the customer's own photo, on their device */}
        <img src={spot.picture} alt={`${title}, as printed on your VOC (Geran)`} /></figure> : null}
      {name === "vehicle_brand" ? <select {...common}><option value="">Choose a brand</option>{VEHICLE_BRANDS.map((brand) => <option key={brand}>{brand}</option>)}</select> : <input {...common} autoComplete="off" {...props} />}
      <p className={shown[name] ? "err" : "h"} id={`order-${name}-note`} role={shown[name] ? "alert" : tidied[name] ? "status" : undefined}>{shown[name] || (tidied[name] ? <b>No spaces or hyphens needed. We removed them for you.</b> : compare ? `We read this ${name === "registration_date" ? `as ${longDate(values[name])}` : "from the picture above"}. Correct it if anything is different.` : spot && values[name] ? <b>This is not the same as the picture above. Check which one is right.</b> : hint)}</p>
      {compare ? <label className="tick"><input type="checkbox" aria-label={`${title} matches my VOC (Geran)`} checked={Boolean(seen[name])} onChange={(event) => { setSeen({ ...seen, [name]: event.target.checked }); setShown({ ...shown, [name]: "" }); }} /> It matches my VOC (Geran)</label> : null}
    </div>;
  };
  const again = { onPaste: (event: React.ClipboardEvent) => event.preventDefault(), maxLength: 20 };
  const plate = { className: "num", autoCapitalize: "characters", spellCheck: false, maxLength: 20 };
  const picture = preview || (!geran && order?.geran_type && !order.hidden && order.geran_type !== "application/pdf" ? `/api/operations/geran/?id=${order.id}` : "");
  // eslint-disable-next-line @next/next/no-img-element -- a private photo that must not pass through the image optimiser
  const photo = picture ? <img className="geran" src={picture} alt="Your VOC (Geran)" /> : null;
  const buttons = <div className="row act">{step ? <button className="btn alt" type="button" disabled={busy} onClick={() => setStep(step - 1)}>Back</button> : reading !== null ? <button className="btn alt" type="button" onClick={typeInstead}>Type it myself</button> : paid || ready ? null : <button className="btn alt" type="button" disabled={busy} onClick={() => { setGeranProblem(""); setLater(true); setStep(1); }}>I’ll upload it later</button>}<Go busy={busy || reading !== null}>{page === "check" ? button || `Pay RM${price}` : "Continue"}</Go></div>;
  const phone = field("owner_phone", "Mobile number", order?.hidden ? "Leave this empty to keep the number you gave us." : "Don’t use spaces or hyphens.", { type: "tel", autoComplete: "tel", maxLength: 20, placeholder: "0123456789" });

  if (picking) return <OrderShell title={picking === "all" ? "What do you need?" : "What do you need to replace?"} item={item}>
    <ItemPicker value={picked} all={picking === "all"} choose={(chosen) => { setPicked(chosen); setPicking(""); }} back={picked ? <button className="btn alt" type="button" onClick={() => setPicking("")}>Back</button> : undefined} />
    {after}
  </OrderShell>;
  return <OrderShell item={item} price={price} title={page === "check" && last ? last : page === "geran" && title ? title : TITLES[page]} progress={{ step: before + step + 1, total: before + pages.length }}>
    {step === 0 ? intro : null}
    {step === 0 && picked !== undefined ? <p className="stop buying"><span><b>{itemTitle(item)}</b><br />RM{price}, {item === "set" ? "installed" : "fitting included"}</span><button className="lk" type="button" onClick={() => setPicking("all")}>Change</button></p> : null}
    {page !== "check" ? <form onSubmit={next} noValidate ref={form}>
      {page === "geran" ? <>
        {reading !== null ? <div className="stop" role="status"><b>Reading your VOC (Geran) for you…</b><progress max={1} value={reading || undefined} /><span className="small mute">This happens on your own device. Usually less than half a minute.</span></div> : outcome ? <p className="stop" role="status"><b>{outcome}</b></p> : null}
        <p>Add a photo or PDF of your VOC (Geran). We read your details from it on this device, so you type less. Our staff check them before we order.</p>
        {photo}
        {ready && !picture ? <p className="stop"><b>Your VOC (Geran) is attached.</b></p> : null}
        {preview ? <p>Can you read every word? If not, take a new photo.</p> : null}
        <label className="upload"><input name="geran" type="file" accept="image/jpeg,image/png,application/pdf" onClick={warmUp} onChange={(event) => void choose(event)} aria-invalid={geranProblem ? true : undefined} aria-describedby="order-geran-note" />{ready ? "Choose a different file" : "Take a photo or choose a file"}</label>
        <p className={geranProblem ? "err" : "small mute"} id="order-geran-note" role={geranProblem ? "alert" : undefined}>{geranProblem || KEEP_FILE}</p>
        <p className="small mute">Only you and our staff can see it. We delete it 30 days after your fitting.</p>
        {paid || ready ? null : <p className="stop"><b>No VOC (Geran) with you?</b><br />Pay first, then upload it from any phone. We order your {itemWords(item).noun} once we have it. Choose “I’ll upload it later”.</p>}
      </> : null}
      {page === "plate" ? <>
        {field("vehicle_registration", "Plate number", "Exactly as on your car.", { ...plate, placeholder: "JB 2026 J" })}
        {field("plate_again", "Plate number again", "Type it once more, so we get it right.", { ...plate, ...again })}
        {phone}
      </> : null}
      {page === "car" ? <>
        {field("vehicle_registration", "Plate number", "Exactly as on your VOC (Geran).", { ...plate, placeholder: "JB 2026 J" })}
        {wasRead("vehicle_registration") ? null : field("plate_again", "Plate number again", "Type it once more, so we get it right.", { ...plate, ...again })}
        {field("vehicle_brand", "Car brand", "")}
        {field("registration_date", "Registration date", "The date on the VOC (Geran), not the day you bought the car.", { type: "date", min: "1990-01-01", max: today() })}
      </> : null}
      {page === "owner" ? <>
        {field("owner_name", "Owner’s full name", "Exactly as on the VOC (Geran).", { maxLength: 150 })}
        {field("owner_id_number", "Owner’s IC or SSM number", "Don’t use spaces or hyphens. Use the SSM number if a company owns the car.", { maxLength: 20, placeholder: "901010101010" })}
        {wasRead("owner_id_number") ? null : field("id_again", "IC or SSM number again", "Type it once more, so we get it right.", again)}
        {phone}
      </> : null}
      {buttons}
    </form> : <form onSubmit={(event) => { event.preventDefault(); save({ ...values, item, workshop_key: FITMENT_KEY, geran_later: later || undefined, details_confirmed: true, fee_agreed: true, no_change_of_mind: true }, geran); }}>
      {later ? <p>Check your plate number and phone. After you pay, upload your VOC (Geran) to start your order.</p> : <><p>Compare each line with your VOC (Geran). JPJ rejects the order if one letter or number is wrong.</p>
        {photo || <p className="small mute">Your VOC (Geran) is attached. Open your own copy to compare.</p>}</>}
      <Summary rows={later ? [["Order", itemTitle(item)], ["Plate", values.vehicle_registration.toUpperCase()], ["Mobile", values.owner_phone], ["VOC (Geran)", "Upload after you pay"], ["Fitting at", site.workshop.address], ["Price", `RM${price}, ${item === "set" ? "installed" : "fitting included"}`]] : [["Order", itemTitle(item)], ["Plate", values.vehicle_registration.toUpperCase()], ["Brand", values.vehicle_brand], ["Registered", longDate(values.registration_date)], ["Owner", values.owner_name], ["IC or SSM", values.owner_id_number], ["Mobile", values.owner_phone || "The number you gave us"], ["Fitting at", site.workshop.address], ["Price", `RM${price}, ${item === "set" ? "installed" : "fitting included"}`]]} />
      {contact}
      <label className="tick"><input type="checkbox" required /> {later ? "My plate number is right" : "Every line matches my VOC (Geran)"}, and my electric or hydrogen car is already registered and on the road.</label>
      {paid ? null : <><label className="tick"><input type="checkbox" required /> If JPJ’s check fails because of a detail I gave, I agree to pay eplate.my a {formatMYR(RECHECK_FEE_MYR)} recheck fee before you try again.</label>
      <label className="tick"><input type="checkbox" required /> Once I pay, I can’t cancel or get a refund because I changed my mind.</label></>}
      {later ? <p className="small mute" style={{ marginTop: 14 }}>If we don’t have your VOC (Geran) 30 days after you pay, we cancel your order and refund you in full.</p> : null}
      {isConfirmed(privacyFacts) && isConfirmed(refundFacts) ? <p className="small mute" style={{ marginTop: 14 }}>See our <Link href="/privacy/" target="_blank">privacy policy</Link> and <Link href="/refunds/" target="_blank">refund rules</Link>.</p> : null}
      {buttons}
    </form>}
    {after}
  </OrderShell>;
}
