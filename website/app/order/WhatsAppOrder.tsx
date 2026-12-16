"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Plate } from "@/components/plate/Plate";
import { cleanNumber, isPlausibleNumber, prettyNumber, setPlateNumber, usePlateNumber } from "@/components/plate/number";
import { site, whatsappLink } from "@/data/site";
import { VEHICLE_BRANDS } from "@/lib/order-options";

/*
 * Orders go to the workshop by WhatsApp until sign-in, document storage and payment are switched on (see app/order/page.tsx).
 * Nothing typed here is sent to or stored by this website, and it never asks for a MyKad or chassis number.
 */
const TYPES = [["bev", "Battery-electric car"], ["fcev", "Hydrogen fuel cell car"], ["hybrid", "Hybrid or plug-in hybrid"], ["ice", "Petrol or diesel"]] as const;
const TITLES = ["Your car type", "Your car", "Check and send"];
type Field = "number" | "brand" | "model" | "name";

export function WhatsAppOrder() {
  const number = usePlateNumber();
  const [step, setStep] = useState(1);
  const [type, setType] = useState("");
  const [values, setValues] = useState(() => ({ number: prettyNumber(number), brand: "", model: "", name: "" }));
  const [errors, setErrors] = useState<Partial<Record<Field | "type", string>>>({});
  const [opened, setOpened] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, opened]);

  const go = (next: number) => { moved.current = true; setErrors({}); setOpened(false); setStep(next); };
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
    if (step === 1) {
      if (!type) return setErrors({ type: "Choose your car type to continue." });
      return go(type === "bev" || type === "fcev" ? 2 : 0);
    }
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
  const label = TYPES.find(([value]) => value === type)?.[1] || "";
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
    <main className="in flow">
      <div className="step">
        {step > 0 ? <><p style={{ margin: 0, fontWeight: 600 }}>Step {step} of 3</p><div className="prog" role="progressbar" aria-label="Order progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step}><i style={{ width: `${(step / 3) * 100}%` }} /></div></> : null}
        <h1 ref={heading} tabIndex={-1} style={{ fontSize: "clamp(32px, 4.4vw, 48px)", marginBottom: 24 }}>{step === 0 ? "JPJePlate isn’t open to your car yet" : opened ? "Now press Send in WhatsApp" : TITLES[step - 1]}</h1>

        {step === 0 ? <div className="stop"><p>It is only for battery-electric and hydrogen cars today. You don’t need to pay or do anything. Your current plates stay as they are.</p>
          <div className="row" style={{ marginTop: 20 }}><Link className="btn" href="/blog/jpjeplate-ice-hybrid-malaysia-rollout/">Read what JPJ has said</Link><button className="btn alt" type="button" onClick={() => { setType(""); go(1); }}>Change my car type</button></div></div> : null}

        {step === 1 ? <form onSubmit={submit} noValidate>
          <fieldset className="pick"><legend style={{ fontSize: 20, marginBottom: 16 }}>What type of car is it?</legend>
            {TYPES.map(([value, title]) => <label key={value}><input type="radio" name="type" value={value} checked={type === value} onChange={() => { setType(value); setErrors({}); }} />{title}</label>)}
            {errors.type ? <p className="err" role="alert">{errors.type}</p> : null}</fieldset>
          <button className="btn" type="submit">Continue</button>
        </form> : null}

        {step === 2 ? <form onSubmit={submit} noValidate ref={form}>
          {field("number", "Plate number", "As shown on your vehicle grant.", { className: "num", maxLength: 16, autoCapitalize: "characters", autoComplete: "off", spellCheck: false, onBlur: () => setValues({ ...values, number: prettyNumber(cleanNumber(values.number)) }) })}
          {field("brand", "Car brand", "")}
          {field("model", "Car model", "For example Atto 3, Model Y or e.MAS 7.", { maxLength: 60, autoComplete: "off" })}
          {field("name", "Your name", "So our team knows who they are talking to.", { maxLength: 80, autoComplete: "name" })}
          <div className="row" style={{ marginTop: 28 }}><button className="btn alt" type="button" onClick={() => go(1)}>Back</button><button className="btn" type="submit">Continue</button></div>
        </form> : null}

        {step === 3 && !opened ? <>
          <dl className="sum">{[["Plate", prettyNumber(cleanNumber(values.number))], ["Car", car], ["Type", label], ["Name", values.name.trim()], ["Price", `RM${site.pricing.packagePrice}, installed`]].map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
          <p>This opens WhatsApp with these details in a message to {site.whatsappDisplay}. You press Send there. You don’t pay anything yet.</p>
          <div className="row" style={{ marginTop: 24 }}><button className="btn alt" type="button" onClick={() => go(2)}>Change details</button><a className="btn" target="_blank" rel="noopener" href={whatsappLink(message)} onClick={() => { moved.current = true; setOpened(true); }}>Send on WhatsApp</a></div>
          <p className="small mute" style={{ marginTop: 22 }}>This website doesn’t save what you type here.</p>
        </> : null}

        {step === 3 && opened ? <>
          <p>Your order starts once your message reaches us.</p>
          <ol className="tl"><li className="on"><b>You send the message</b>We reply during workshop hours.</li><li><b>We check your car</b>Then we tell you how to send your vehicle grant and MyKad, and how to pay.</li><li><b>We submit to JPJePlate</b>Within 1 working day of having both.</li><li><b>Plates at our workshop</b>Usually 3 to 7 working days later.</li><li><b>Fitting in Permas Jaya</b>We WhatsApp you to agree a time.</li></ol>
          <div className="row"><a className="btn" target="_blank" rel="noopener" href={whatsappLink(message)}>Open WhatsApp again</a><button className="btn alt" type="button" onClick={() => setOpened(false)}>Back to my details</button></div>
        </> : null}
      </div>
      <aside><div className="lift"><Plate delay={150} /></div><p className="small mute" style={{ marginTop: 20 }}>Illustration only. Final plate follows JPJ’s format.</p>
        <div className="x"><p style={{ marginTop: 22 }}><b>RM{site.pricing.packagePrice}, installed</b><br />Front and rear plates, delivery to our workshop, fitting and invoice.</p><p style={{ margin: 0 }}>Need help? <a target="_blank" rel="noopener" href={whatsappLink()}>WhatsApp {site.whatsappDisplay}</a></p></div></aside>
    </main>
  );
}
