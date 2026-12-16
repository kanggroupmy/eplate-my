"use client";
import Image from "next/image";
import { useState } from "react";
import { Plate } from "@/components/plate/Plate";
import { StickerText } from "@/components/plate/StickerText";
import { SAMPLE_NUMBER, prettyNumber, usePlateNumber } from "@/components/plate/number";

type View = "front" | "rear" | "sticker";
/* Name, then left, top, width and height of the highlight in percent, then the explanation. */
type Feature = [string, number, number, number, number, string];
const VIEWS: Record<View, { size: string; features: Feature[] }> = {
  front: {
    size: "52 cm wide, 11 cm high",
    features: [
      ["RFID chip", 36, 3.5, 20, 12, "Built into the front plate, so it can be read electronically."],
      ["Security screws", 1.6, 40, 3.9, 20, "One-way screws hold the plate at both ends. They make theft harder."],
      ["Holographic strip", 10, 3, 2.3, 94, "A shiny strip that helps show the plate is genuine."],
      ["Embossed numbers", 17, 15, 76, 71, "The characters are raised from the plate, so they won’t peel off."],
      ["Security foil", 17, 15, 76, 71, "The front characters carry a high-security foil against copying."],
      ["Serial number", 85.6, 5, 6.9, 10, "Engraved by laser. Every plate has its own."],
      ["QR code", 93.8, 71, 4.8, 20, "Holds a digital signature used to check the plate."]
    ]
  },
  rear: {
    size: "52 cm wide, 11 cm high",
    features: [
      ["Security screws", 1.6, 40, 3.9, 20, "One-way screws hold the plate at both ends. They make theft harder."],
      ["Holographic strip", 10, 3, 2.3, 94, "A shiny strip that helps show the plate is genuine."],
      ["Embossed numbers", 17, 15, 76, 71, "The characters are raised from the plate, so they won’t peel off."],
      ["Serial number", 85.6, 5, 6.9, 10, "Engraved by laser. Every plate has its own."],
      ["QR code", 93.8, 71, 4.8, 20, "Holds a digital signature used to check the plate."]
    ]
  },
  sticker: {
    size: "10 cm wide, 5 cm high",
    features: [
      ["RFID chip", 24, 7, 52, 65, "Built into the sticker, which goes on your windscreen."],
      ["QR code", 75.4, 54.5, 20.5, 41, "Matches the QR code on your plates, as a second way to identify the car."],
      ["Plate number", 4, 63, 38, 29, "The same number and serial details as your plates."]
    ]
  }
};

const TABS: [View, string][] = [
  ["front", "Front"],
  ["rear", "Rear"],
  ["sticker", "Sticker"]
];

export function CloserLook() {
  const [view, setView] = useState<View>("front");
  const [selected, setSelected] = useState(0);
  const number = usePlateNumber() || SAMPLE_NUMBER;
  const { size, features } = VIEWS[view];
  const [name, left, top, width, height, body] = features[selected];
  return (
    <section className="band look" id="look">
      <div className="in">
        <div className="hd">
          <h2>Look closer</h2>
          <p className="mute">Tap a feature to find it on the plate.</p>
          <fieldset className="seg">
            <legend>View</legend>
            <div>
              {TABS.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="plate-view"
                    checked={view === value}
                    onChange={() => {
                      setView(value);
                      setSelected(0);
                    }}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="zoom lift" style={view === "sticker" ? { maxWidth: 560 } : undefined}>
          {view === "sticker" ? (
            <div className="zs">
              <Image src="/images/plate/sticker.jpg" width={1000} height={500} sizes="560px" alt={`RFID windscreen sticker showing ${prettyNumber(number)}`} />
              <StickerText />
            </div>
          ) : (
            <Plate kind={view} delay={view === "front" ? 350 : 0} />
          )}
          <span className="ring" style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }} />
        </div>
        <p className="dim">{size}</p>
        <div className="chips" role="group" aria-label="Features">
          {features.map(([label], index) => (
            <button type="button" key={label} aria-pressed={index === selected} onClick={() => setSelected(index)}>
              {label}
            </button>
          ))}
        </div>
        <p className="zoomt" role="status">
          <b>{name}</b>
          {body}
        </p>
        <p className="small mute fineprint">
          Computer-made images of the plate, not official JPJ artwork. The QR code and serial number are not real. Feature details:{" "}
          <a target="_blank" rel="noopener" href="https://jpjeplate.jpj.gov.my">
            official JPJePlate website
          </a>
          .
         Car at the top of this page based on{" "}
          <a target="_blank" rel="noopener" href="https://sketchfab.com/3d-models/tesla-white-car-2a4ee44439dc4b1b98f452a9ff427116">
            Tesla White car
          </a>{" "}
          by aarajesh,{" "}
          <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">
            CC BY 4.0
          </a>
          , repainted with badges removed.
        </p>
      </div>
    </section>
  );
}
