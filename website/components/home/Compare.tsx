"use client";
import { useState, type CSSProperties } from "react";
import { Plate } from "@/components/plate/Plate";

const OLD = [["t l", "No chip", "It can’t be read by RFID systems."], ["t r", "Stuck-on letters", "Plastic characters are glued in place."], ["b l", "Hard to see at night", "The plate does not reflect light."], ["b r", "Cracks and fades", "Sun and rain wear the plastic down."]];
const NEW = [["t l", "RFID chip inside", "Ready for future road systems."], ["t r", "Embossed numbers", "Pressed into the plate, not glued on."], ["b l", "Clear at night", "The surface reflects headlights."], ["b r", "Harder to steal or copy", "One-way screws and a QR code."]];
const callouts = (items: string[][]) => items.map(([place, title, body]) => <div className={`co ${place}`} key={title}><b>{title}</b>{body}</div>);

export function Compare() {
  const [split, setSplit] = useState(50);
  return (
    <section className="band night cmp" id="compare">
      <div className="in hd"><h2>See what changes</h2><p className="mute">Drag to compare your old plate with JPJePlate.</p></div>
      <div className="stage" style={{ "--x": `${split}%` } as CSSProperties}>
        <div className="ly o"><div className="p lift"><Plate kind="old" delay={350} /></div>{callouts(OLD)}</div>
        <div className="ly n"><div className="p lift"><Plate delay={350} /></div>{callouts(NEW)}</div>
        <input type="range" min={0} max={100} value={split} onChange={(event) => setSplit(Number(event.target.value))} aria-label="Compare the old plate with JPJePlate. Lower values show more of JPJePlate." />
        <div className="bar"><i /></div>
      </div>
      <div className="in ends"><button type="button" onClick={() => setSplit(100)}>Old plate</button><button type="button" onClick={() => setSplit(0)}>JPJePlate</button></div>
    </section>
  );
}
