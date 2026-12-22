"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plate } from "@/components/plate/Plate";
import { isPlausibleNumber, prettyNumber, setPlateNumber, usePlateNumber } from "@/components/plate/number";
import { CarTurn } from "./CarTurn";
import { PRICE_MYR } from "@/lib/domain";

export function Hero() {
  const router = useRouter();
  const number = usePlateNumber();
  const [text, setText] = useState(() => prettyNumber(number));
  const note = [
    !number ? "Showing a sample number." : isPlausibleNumber(number) ? "" : "A plate number needs letters, then numbers. For example JB 2026.",
    number.length > 8 ? "Numbers with 9 to 13 characters use smaller lettering." : "",
    "Illustration only. Final plate follows JPJ’s format."
  ].filter(Boolean).join(" ");
  return (
    <div className="turn"><section className="hero">
      <Image className="bgi" src="/images/plate/hero-dusk.jpg" alt="" width={2600} height={2181} priority quality={85} sizes="(max-width: 600px) 292vw, 2600px" />
      <div className="hold"><Plate kind="rear" /></div>
      <CarTurn />
      <div className="in tx">
        <h1>Your EV’s new eplate</h1>
        <p>Order your JPJePlate online and get it fitted in Johor Bahru. RM{PRICE_MYR}, for battery-electric and hydrogen cars only.</p>
      </div>
      <div className="in arrival"><h2>One number, three places</h2><p>Front plate, rear plate and windscreen sticker all match.</p></div>
      <div className="try">
        <form onSubmit={(event) => { event.preventDefault(); router.push("/order/"); }}>
          <label htmlFor="plate-number">Type your plate number</label>
          <input id="plate-number" value={text} maxLength={16} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Your plate number"
            onChange={(event) => { setText(event.target.value); setPlateNumber(event.target.value); }} onBlur={() => setText(prettyNumber(number))} />
          <button className="btn wh" type="submit">Order now</button>
        </form>
        <p className="note" role="status">{note}</p>
        <p className="note ordered">Already ordered? <Link href="/check/">Check my order</Link></p>
      </div>
    </section></div>
  );
}
