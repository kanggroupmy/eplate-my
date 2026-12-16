"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Plate } from "@/components/plate/Plate";
import { StickerText } from "@/components/plate/StickerText";
import { prettyNumber, usePlateNumber } from "@/components/plate/number";
import { pin, type Corners } from "@/components/plate/pin";

/* Corners of each blank item in the 2200 x 850 studio photo: top left, top right, bottom right, bottom left. */
const CORNERS: Record<"front" | "rear" | "sticker", Corners> = {
  front: [[203.1, 166.83], [1516.92, 84.95], [1569.12, 305.15], [176.02, 397.25]],
  rear: [[305.09, 496.28], [1728.89, 399.6], [1799.69, 660.42], [282.3, 770.32]],
  sticker: [[1662.08, 154.22], [1918.39, 179.79], [1920.58, 273.67], [1657.92, 246.81]]
};
export function PlateSet() {
  const photo = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const number = usePlateNumber();
  useEffect(() => {
    const element = photo.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setScale(element.clientWidth / 2200));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="band night set" id="set">
      <div className="in hd"><h2>Everything in one set</h2><p className="mute">{number ? `Shown with your number, ${prettyNumber(number)}.` : "Shown with a sample number. Type yours at the top to see it here."}</p></div>
      <figure>
        <div className="ph" ref={photo}>
          <Image src="/images/plate/set-true-scale.jpg" width={2200} height={850} quality={85} sizes="(max-width: 1720px) 100vw, 1720px" alt="A JPJePlate set, drawn to scale: front plate, rear plate, RFID windscreen sticker, four one-way screws and two screw caps" />
          <div className="pj" style={{ transform: `scale(${scale})` }}>
            <Plate studio delay={350} style={{ transform: pin(1040, 236, CORNERS.front) }} />
            <Plate studio kind="rear" delay={350} style={{ transform: pin(1040, 236, CORNERS.rear) }} />
            <span className="stk" style={{ transform: pin(1000, 500, CORNERS.sticker) }}><StickerText /></span>
          </div>
        </div>
      </figure>
      <div className="in"><ul>
        <li><b>Front plate</b>With an RFID chip inside.</li><li><b>Rear plate</b>Same number, marked REAR.</li>
        <li><b>RFID sticker</b>Goes on your windscreen.</li><li><b>Security screws</b>One-way, so they’re hard to remove.</li>
      </ul></div>
    </section>
  );
}
