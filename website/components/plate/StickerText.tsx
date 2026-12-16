"use client";
import { SAMPLE_NUMBER, prettyNumber, usePlateNumber } from "./number";

export function StickerText() {
  const number = prettyNumber(usePlateNumber() || SAMPLE_NUMBER);
  return <><b style={{ transformOrigin: "0 50%", transform: `scaleX(${Math.min(1, 7.6 / number.length).toFixed(2)})` }}>{number}</b><i>Serial: SAMPLE</i></>;
}
