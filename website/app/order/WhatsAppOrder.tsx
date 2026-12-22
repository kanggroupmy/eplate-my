"use client";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { cleanNumber, isPlausibleNumber, prettyNumber, setPlateNumber, usePlateNumber } from "@/components/plate/number";
import { site, whatsappLink } from "@/data/site";
import { VEHICLE_BRANDS } from "@/lib/order-options";
import { canUsePlate, CarType, NOT_YET, NotYet, typeLabel } from "./CarType";
import { OrderShell, Summary } from "./OrderShell";

/*
 * Orders go to the workshop by WhatsApp until sign-in, document storage and payment are switched on (see app/order/page.tsx).
 * Nothing typed here is sent to or stored by this website, and it never asks for a MyKad or chassis number.
 */
const TITLES = ["Your car type", "Your car", "Check and send"];
type Field = "number" | "brand" | "model" | "name";

export function WhatsAppOrder() {
  const number = usePlateNumber();
  const [step, setStep] = useState(1);
  const [type, setType] = useState("");
  const [values, setValues] = useState(() => ({ number: prettyNumber(number), brand: "", model: "", name: "" }));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [opened, setOpened] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const go = (next: number) => { setErrors({}); setOpened(false); setStep(next); };
  const check: Record<Field, () => string> = {
    number: () => !cleanNumber(values.number) ? "Enter your plate number." : isPlausibleNumber(cleanNumber(values.number)) ? "" : "Check the plate number. It needs letters, then up to 4 numbers, like JB 2026. The limit is 13 characters.",
    brand: () => values.brand ? "" : "Choose your car brand.",
    model: () => values.model.trim() ? "" : "Enter your car model, for example Atto 3.",
    name: () => values.name.trim().length > 1 ? "" : "Enter your name so we know who to reply to."
  };
  const change = (field: Field) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues({ ...values, [field]: event.target.value });
    setErrors({ ...errors, [field]: undefined });
    if (field === "number") setPlateNumber(event.target.value);
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = Object.fromEntries((Object.keys(check) as Field[]).map((field) => [field, check[field]()]).filter(([, message]) => message)) as Partial<Record<Field, string>>;
    const first = Object.keys(found)[0];
    if (first) {
      setErrors(found);
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    go(3);
  }

  const car = `${values.brand} ${values.model.trim()}`;
  const label = typeLabel(type);
  const message = `Hi eplate.my, I’d like to order a JPJePlate.\n\nPlate number: ${prettyNumber(cleanNumber(values.number))}\nCar: ${car}\nType: ${label}\nName: ${values.name.trim()}\n\nFitting at Permas Jaya, RM${site.pricing.packagePrice} installed.`;

  const field = (name: Field, title: string, hint: string, props: Record<string, unknown> = {}) => (
    <div className={`f${errors[name] ? " bad" : ""}`}>
      <label className="l" htmlFor={`order-${name}`}>{title}</label>
      {name === "brand"
        ? <select id="order-brand" name="brand" value={values.brand} onChange={change("brand")} aria-invalid={Boolean(errors.brand)} aria-describedby="order-brand-note"><option value="">Choose a brand</option>{VEHICLE_BRANDS.map((brand) => <option key={brand}>{brand}</option>)}<option>Other</option></select>
        : <input id={`order-${name}`} name={name} value={values[name]} onChange={change(name)} aria-invalid={Boolean(errors[name])} aria-describedby={`order-${name}-note`} {...props} />}
      <p className={errors[name] ? "err" : "h"} id={`order-${name}-note`}>{errors[name] || hint}</p>
    </div>
  );

  return (
    <OrderShell title={step === 0 ? NOT_YET : opened ? "Now press Send in WhatsApp" : TITLES[step - 1]} progress={step ? { step, total: 3 } : undefined}>
        {step === 0 ? <NotYet back={() => { setType(""); go(1); }} /> : null}

        {step === 1 ? <CarType value={type} choose={(chosen) => { setType(chosen); go(canUsePlate(chosen) ? 2 : 0); }} /> : null}

        {step === 2 ? <form onSubmit={submit} noValidate ref={form}>
          {field("number", "Plate number", "As shown on your vehicle grant.", { className: "num", maxLength: 16, autoCapitalize: "characters", autoComplete: "off", spellCheck: false, onBlur: () => setValues({ ...values, number: prettyNumber(cleanNumber(values.number)) }) })}
          {field("brand", "Car brand", "")}
          {field("model", "Car model", "For example Atto 3, Model Y or e.MAS 7.", { maxLength: 60, autoComplete: "off" })}
          {field("name", "Your name", "So our team knows who they are talking to.", { maxLength: 80, autoComplete: "name" })}
          <div className="row" style={{ marginTop: 28 }}><button className="btn alt" type="button" onClick={() => go(1)}>Back</button><button className="btn" type="submit">Continue</button></div>
        </form> : null}

        {step === 3 && !opened ? <>
          <Summary rows={[["Plate", prettyNumber(cleanNumber(values.number))], ["Car", car], ["Type", label], ["Name", values.name.trim()], ["Price", `RM${site.pricing.packagePrice}, installed`]]} />
          <p>This opens WhatsApp with these details in a message to {site.whatsappDisplay}. You press Send there. You don’t pay anything yet.</p>
          <div className="row" style={{ marginTop: 24 }}><button className="btn alt" type="button" onClick={() => go(2)}>Change details</button><a className="btn" target="_blank" rel="noopener" href={whatsappLink(message)} onClick={() => setOpened(true)}>Send on WhatsApp</a></div>
          <p className="small mute" style={{ marginTop: 22 }}>This website doesn’t save what you type here.</p>
        </> : null}

        {step === 3 && opened ? <>
          <p>Your order starts once your message reaches us.</p>
          <ol className="tl"><li className="on"><b>You send the message</b>We reply during workshop hours.</li><li><b>We check your car</b>Then we tell you how to send your vehicle grant and MyKad, and how to pay.</li><li><b>We submit to JPJePlate</b>Within 1 working day of having both.</li><li><b>Plates at our workshop</b>Usually 3 to 7 working days later.</li><li><b>Fitting in Permas Jaya</b>We WhatsApp you to agree a time.</li></ol>
          <div className="row"><a className="btn" target="_blank" rel="noopener" href={whatsappLink(message)}>Open WhatsApp again</a><button className="btn alt" type="button" onClick={() => setOpened(false)}>Back to my details</button></div>
        </> : null}
    </OrderShell>
  );
}
