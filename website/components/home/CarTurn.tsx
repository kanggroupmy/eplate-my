"use client";
import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { Plate } from "@/components/plate/Plate";
import { StickerText } from "@/components/plate/StickerText";
import { pin, type Corners } from "@/components/plate/pin";
import path from "@/data/car-turn.json";

/*
 * Scroll-driven turn of the hero car, from the rear to the front. The car is a set of pre-rendered frames drawn on a canvas;
 * the plates and the windscreen sticker are live and pinned to their corners in every frame (data/car-turn.json, in
 * fractions of the frame). Frames load after the page, coarse to fine, and the nearest one that has arrived is shown.
 */
type Spot = { c: number[][]; f: number };
type Step = { rear?: Spot; front?: Spot; sticker?: Spot };
const steps = path.steps as Step[];
const LAST = steps.length - 1;
const W = 1200;
const H = Math.round((W * 5.2) / 6.2);
/* The canvas is finer than the moving frames because the last frame, where the turn rests, is a larger picture. */
const SHARP = 1.6;
const BOX = { rear: [1040, 236], front: [1040, 236], sticker: [1000, 500] } as const;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ramp = (from: number, to: number, value: number) => clamp((value - from) / (to - from));

const smooth = (value: number) => value * value * (3 - 2 * value);

/* First and last frame, then halves, quarters and so on, so the turn is usable early. */
function loadOrder() {
  const order = [0, LAST];
  for (let gap = 16; gap >= 1; gap /= 2) for (let i = 0; i <= LAST; i += gap) if (!order.includes(i)) order.push(i);
  return order;
}

export function CarTurn() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const spots = { rear: useRef<HTMLDivElement>(null), front: useRef<HTMLDivElement>(null), sticker: useRef<HTMLDivElement>(null) };
  const { rear, front, sticker } = spots;
  const card = useRef<HTMLDivElement>(null);
  const line = useRef<SVGLineElement>(null);

  useEffect(() => {
    const scene = canvas.current?.closest<HTMLElement>(".hero");
    const track = scene?.closest<HTMLElement>(".turn");
    const context = canvas.current?.getContext("2d");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!scene || !track || !context || connection?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const frames: (HTMLImageElement | undefined)[] = [];
    const folder = window.innerWidth <= 600 ? "s" : "l";
    let stopped = false, handle = 0, current = 0, shown = -1, dirty = true;

    const nearest = (index: number) => {
      for (let gap = 0; gap <= LAST; gap++) for (const i of [index - gap, index + gap]) if (frames[i]) return i;
      return -1;
    };
    const draw = (index: number) => {
      const frame = frames[index]!;
      context.drawImage(frame, 0, 0, W * SHARP, H * SHARP);
      for (const [name, ref] of [["rear", rear], ["front", front], ["sticker", sticker]] as const) {
        const element = ref.current, spot = steps[index][name];
        if (!element) continue;
        element.style.visibility = spot ? "visible" : "hidden";
        if (!spot) continue;
        element.style.transform = pin(BOX[name][0], BOX[name][1], spot.c.map(([x, y]) => [x * W, y * H]) as Corners);
        element.style.filter = `brightness(${(0.62 + 0.32 * spot.f ** 0.5).toFixed(2)})`;
      }
    };
    const tick = () => {
      handle = 0;
      if (stopped) return;
      const room = track.offsetHeight - scene.offsetHeight;
      const target = clamp(-track.getBoundingClientRect().top / (room * 0.9));
      const gap = target - current;
      current = Math.abs(gap) < 0.0015 ? target : current + gap * 0.2;
      /* Linger on the plates at both ends and pass the side of the car quickly. */
      const index = nearest(Math.round((0.4 * current + 0.6 * smooth(current)) * LAST));
      const turning = current > 0.004 && index >= 0;
      if (index >= 0 && (index !== shown || dirty)) { draw(index); shown = index; dirty = false; }
      /* The front view sits a little lower on wide screens, to clear the heading, but always stops short of the input box. */
      const width = scene.clientWidth, wide = width >= 980;
      const plate = rig.current!.offsetWidth / 6.2, box = scene.querySelector<HTMLElement>(".try")!;
      const base = (parseFloat(getComputedStyle(scene).getPropertyValue("--py")) / 100) * scene.clientHeight;
      const plateEnd = base + (Math.max(...(steps[LAST].front?.c.map((corner) => corner[1]) || [0.67])) - 0.6154) * plate * 5.2;
      const drop = Math.min(wide ? 54 : 0, box.offsetTop - 26 - plateEnd) * smooth(ramp(0.55, 1, current));
      const style = scene.style;
      style.setProperty("--drop", `${drop.toFixed(1)}px`);
      style.setProperty("--intro", (1 - ramp(0.01, 0.12, turning ? current : 0)).toFixed(3));
      style.setProperty("--outro", ramp(0.9, 1, turning ? current : 0).toFixed(3));
      scene.classList.toggle("turning", turning);
      scene.classList.toggle("arrived", turning && current > 0.93);
      if (turning && current > 0.85 && sticker.current && card.current && line.current) {
        const from = sticker.current.getBoundingClientRect(), frame = scene.getBoundingClientRect();
        const x = from.left + from.width / 2 - frame.left, y = from.top + from.height / 2 - frame.top;
        const left = wide ? Math.min(width - 230, x + 190) : width / 2 - 68, top = wide ? y - 34 : 238;
        card.current.style.left = `${left}px`;
        card.current.style.top = `${top}px`;
        for (const [name, value] of [["x1", x], ["y1", y], ["x2", wide ? left : left + 60], ["y2", wide ? top + 48 : top + 60]] as const) line.current.setAttribute(name, value.toFixed(1));
      }
      if (current !== target) ask();
    };
    const ask = () => { if (!handle) handle = requestAnimationFrame(tick); };
    const resize = () => { rig.current!.style.setProperty("--fit", String(rig.current!.offsetWidth / W)); ask(); };

    const load = async () => {
      const queue = loadOrder();
      const worker = async () => {
        while (queue.length && !stopped) {
          const i = queue.shift()!;
          const image = new window.Image();
          image.src = `/images/turn/${folder}/${String(i).padStart(2, "0")}.webp`;
          try { await image.decode(); frames[i] = image; dirty = true; ask(); } catch { /* A missing frame is skipped. */ }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    };
    const begin = () => window.setTimeout(load, 300);
    if (document.readyState === "complete") begin(); else window.addEventListener("load", begin, { once: true });
    resize();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      stopped = true;
      cancelAnimationFrame(handle);
      window.removeEventListener("load", begin);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", resize);
    };
  }, [rear, front, sticker]);

  return (
    <>
      <div className="rig" ref={rig}>
        <canvas ref={canvas} width={W * SHARP} height={H * SHARP} aria-hidden="true" />
        <div className="spots" style={{ width: W, height: H } as CSSProperties}>
          <div ref={rear}><Plate kind="rear" /></div>
          <div ref={front}><Plate delay={120} /></div>
          <div ref={sticker} className="stk glass" aria-hidden="true"><StickerText /></div>
        </div>
      </div>
      <svg className="pointer" aria-hidden="true"><line ref={line} /></svg>
      <div className="closeup" ref={card} aria-hidden="true">
        <div className="zs"><Image src="/images/plate/sticker.jpg" width={1000} height={500} sizes="190px" alt="" /><StickerText /></div>
        <span>RFID sticker</span>
      </div>
    </>
  );
}
