"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { relief, type PlateKind } from "./relief";
import { SAMPLE_NUMBER, prettyNumber, splitNumber, usePlateNumber } from "./number";

const LABEL: Record<PlateKind, string> = { front: "Front JPJePlate", rear: "Rear JPJePlate", old: "Ordinary plastic plate", taxi: "Taxi JPJePlate" };
const cache = new Map<string, HTMLCanvasElement>();

function draw(value: string, kind: PlateKind) {
  const scale = window.innerWidth < 700 ? 2 : 2.4;
  const key = `${kind}:${value}:${scale}`;
  let plate = cache.get(key);
  if (!plate) {
    plate = relief(splitNumber(value), kind, scale);
    cache.set(key, plate);
    if (cache.size > 18) cache.delete(cache.keys().next().value as string);
  }
  return plate;
}

/* Matches a plate to the light in the studio photo: brighter on the left, darker to the right. */
function addStudioLight(context: CanvasRenderingContext2D, plate: HTMLCanvasElement, kind: PlateKind) {
  const { width, height } = plate;
  const front = kind === "front";
  const gradient = (stops: number[][], colour: (value: number) => string) => {
    const fill = context.createLinearGradient(0, 0, width, 0);
    stops.forEach(([offset, value]) => fill.addColorStop(offset, colour(value)));
    return fill;
  };
  const shade = front ? [[0.1, 1], [0.3, 0.93], [0.5, 0.84], [0.85, 0.86]] : [[0.1, 0.9], [0.3, 0.86], [0.5, 0.8], [0.85, 0.83]];
  const haze = front ? [[0, 0.42], [0.2, 0.4], [0.42, 0.26], [0.62, 0.18], [1, 0.17]] : [[0, 0.24], [0.2, 0.22], [0.45, 0.14], [1, 0.13]];
  context.globalCompositeOperation = "multiply";
  context.fillStyle = gradient(shade, (v) => `rgb(${Math.floor(v * 255)},${Math.floor(Math.min(1, v * 1.03) * 255)},${Math.floor(Math.min(1, v * 1.065) * 255)})`);
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
  context.fillStyle = gradient(haze, (v) => `rgba(198,208,222,${v})`);
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(plate, 0, 0);
}

/* `number` shows a fixed number instead of the one the visitor typed. `delay` lets pictures further down the page wait until typing pauses. */
export function Plate({ kind = "front", studio = false, delay = 0, number, style }: { kind?: PlateKind; number?: string; studio?: boolean; delay?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visitor = usePlateNumber();
  const typed = number ? "" : visitor;
  const value = number || typed || SAMPLE_NUMBER;
  useEffect(() => {
    const paint = () => {
      const canvas = ref.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return;
      const plate = draw(value, kind);
      canvas.width = plate.width;
      canvas.height = plate.height;
      context.drawImage(plate, 0, 0);
      if (studio) addStudioLight(context, plate, kind);
    };
    const timer = window.setTimeout(paint, delay);
    return () => window.clearTimeout(timer);
  }, [value, kind, studio, delay]);
  return <canvas ref={ref} className="plate" width={1040} height={236} style={style} role="img" aria-label={`${LABEL[kind]} showing ${prettyNumber(value)}${typed ? "" : ", a sample number"}`} />;
}
