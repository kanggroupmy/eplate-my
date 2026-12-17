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
 * fractions of the full 6.2 x 5.2 picture). There are two cuts of the same pictures, each holding only what its screens show:
 * "w" for wide screens and "t" for tall ones. Frames load after the page, coarse to fine. They are kept compressed, and
 * the ones around the current position are decoded ahead of time, away from the main thread.
 */
type Spot = { c: number[][]; f: number };
type Step = { rear?: Spot; front?: Spot; sticker?: Spot };
const steps = path.steps as Step[];
const LAST = steps.length - 1;
/* Layout box the corner positions are scaled to. */
const W = 1200;
const H = Math.round((W * 5.2) / 6.2);
const CUTS = { w: path.w, t: path.t };
type Cut = keyof typeof CUTS;
const AHEAD = 7, BEHIND = 2, KEEP = 14, DECODERS = 3;
/* Seconds the picture takes to catch up with the scroll position. */
const GLIDE = 0.16;
const BOX = { rear: [1040, 236], front: [1040, 236], sticker: [1000, 500] } as const;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ramp = (from: number, to: number, value: number) => clamp((value - from) / (to - from));
const smooth = (value: number) => value * value * (3 - 2 * value);
/*
 * Scroll position to frame. The plates are the point, so the curve lingers on the rear and the front and sweeps past the side:
 * the middle 60% of the turn takes only the middle quarter of the scroll.
 */
const sweep = (value: number) => value ** 3.4 / (value ** 3.4 + (1 - value) ** 3.4);
const frameAt = (value: number) => (0.2 * value + 0.8 * sweep(value)) * LAST;

/* First and last frame, then every 64th, 32nd and so on, so the turn is usable early. */
function loadOrder() {
  const order = new Set([0, LAST]);
  for (let gap = 64; gap >= 1; gap /= 2) for (let i = 0; i <= LAST; i += gap) order.add(i);
  return [...order];
}

/* Centre and width of the plate nearest the camera in a frame, in fractions of the picture. */
const plateIn = (step: Step | undefined, name: "rear" | "front") => {
  const c = step?.[name]?.c;
  return c && { x: (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, y: (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4, w: Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) };
};

export function CarTurn() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const spots = { rear: useRef<HTMLDivElement>(null), front: useRef<HTMLDivElement>(null), sticker: useRef<HTMLDivElement>(null) };
  const { rear, front, sticker } = spots;
  const card = useRef<HTMLDivElement>(null);
  const line = useRef<SVGLineElement>(null);

  useEffect(() => {
    const scene = canvas.current?.closest<HTMLElement>(".hero");
    const track = scene?.closest<HTMLElement>(".turn");
    const context = canvas.current?.getContext("2d", { alpha: false });
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!scene || !track || !context || connection?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cut: Cut | undefined, files: (Blob | undefined)[] = [], round = 0;
    const ready = new Map<number, ImageBitmap>(), busy = new Set<number>();
    let stopped = false, handle = 0, then = 0, current = 0, speed = 0, shown = -1, wanted = 0, heading = 1, stride = 1, dirty = true;
    /* Measured once per resize, not on every frame. */
    let room = 1, start = 0, width = 0, wide = true, lowest = 0, size = 1, spare = 0;

    const closest = <T,>(index: number, has: (i: number) => T) => {
      for (let gap = 0; gap <= LAST; gap++) for (const i of [index - gap, index + gap]) if (i >= 0 && i <= LAST && has(i)) return i;
      return -1;
    };
    const decode = () => {
      const list: number[] = [];
      for (let k = 0; k <= AHEAD; k++) { list.push(wanted + k * heading * stride); if (k && k <= BEHIND) list.push(wanted - k * heading); }
      if (!files[wanted]) list.unshift(closest(wanted, (i) => files[i]));
      for (const i of list) {
        if (busy.size >= DECODERS) return;
        const file = files[i];
        if (!file || ready.has(i) || busy.has(i)) continue;
        const mine = round;
        busy.add(i);
        createImageBitmap(file).then((bitmap) => {
          if (stopped || mine !== round) return bitmap.close();
          ready.set(i, bitmap);
          /* Let go of the pictures furthest from here. */
          while (ready.size > KEEP) {
            const far = [...ready.keys()].reduce((x, y) => (Math.abs(x - wanted) > Math.abs(y - wanted) ? x : y));
            ready.get(far)!.close();
            ready.delete(far);
          }
          ask();
        }, () => { if (mine === round) files[i] = undefined; }).finally(() => { if (mine === round) { busy.delete(i); decode(); } });
      }
    };
    const draw = (index: number) => {
      context.drawImage(ready.get(index)!, 0, 0);
      for (const [name, ref] of [["rear", rear], ["front", front], ["sticker", sticker]] as const) {
        const element = ref.current, spot = steps[index][name];
        if (!element) continue;
        element.style.visibility = spot ? "visible" : "hidden";
        if (!spot) continue;
        element.style.transform = pin(BOX[name][0], BOX[name][1], spot.c.map(([x, y]) => [x * W, y * H]) as Corners);
        element.style.filter = `brightness(${(0.62 + 0.32 * spot.f ** 0.5).toFixed(2)})`;
      }
    };
    const tick = (now: number) => {
      handle = 0;
      if (stopped) return;
      const target = clamp((window.scrollY - start) / room);
      /* Critically damped spring: eases into motion and out of it, whatever the steps of the scroll wheel. */
      const time = clamp((now - then) / 1000, 0.004, 0.05), omega = 2 / GLIDE, gap = current - target;
      const pull = (speed + omega * gap) * time, decay = Math.exp(-omega * time);
      then = now;
      speed = (speed - omega * pull) * decay;
      current = target + (gap + pull) * decay;
      if (Math.abs(current - target) < 0.0004 && Math.abs(speed) < 0.004) { current = target; speed = 0; }
      current = clamp(current);
      const next = Math.round(frameAt(current));
      /* In the quick part pictures are skipped, so decode the ones that will be shown. */
      if (next !== wanted) { heading = next > wanted ? 1 : -1; stride = clamp(Math.abs(next - wanted), 1, 6); wanted = next; } else stride = 1;
      decode();
      const index = closest(wanted, (i) => ready.has(i));
      const turning = current > 0.004 && index >= 0;
      if (index >= 0 && (index !== shown || dirty)) { draw(index); shown = index; dirty = false; }
      const style = scene.style;
      const drop = Math.min(wide ? 54 : 0, lowest) * smooth(ramp(0.55, 1, current));
      /*
       * Between two pictures, nudge and scale the shown one so that its plate travels on without steps. On tall screens the
       * picture is hardly wider than the screen, so it is also enlarged a little to leave room for that.
       */
      if (index >= 0) {
        const past = clamp(frameAt(current) - index, -0.5, 0.5), name = steps[index].rear ? "rear" : "front", part = Math.abs(past);
        const here = plateIn(steps[index], name), next = plateIn(steps[index + Math.sign(past)], name), tall = (size * 5.2) / 6.2;
        const zoom = cut === "t" ? 1 + 0.03 * smooth(ramp(0, 0.1, current)) : 1;
        let grow = 1, x = 0, y = 0;
        if (here && next) {
          grow = 1 + (next.w / here.w - 1) * part;
          x = (here.x + (next.x - here.x) * part - 1) * size - grow * (here.x - 1) * size;
          y = (here.y + (next.y - here.y) * part - 1.2308) * tall + drop - grow * ((here.y - 1.2308) * tall + drop);
        }
        /* The origin of the scale is not the middle of the screen, because the rig is shifted by half its size. */
        x = x * zoom + (zoom - 1) * 0.5 * size; y = y * zoom + (zoom - 1) * 0.6154 * tall;
        const room = spare + ((zoom - 1) * width) / 2, middle = (zoom * grow - 1) * 0.5 * size;
        rig.current!.style.translate = `${(middle + clamp(x - middle, -room, room)).toFixed(2)}px ${y.toFixed(2)}px`;
        rig.current!.style.scale = (zoom * grow).toFixed(5);
      }
      /* The front view sits a little lower on wide screens, to clear the heading, but always stops short of the input box. */
      style.setProperty("--drop", `${drop.toFixed(1)}px`);
      style.setProperty("--intro", (1 - ramp(0.01, 0.12, turning ? current : 0)).toFixed(3));
      style.setProperty("--outro", ramp(0.9, 1, turning ? current : 0).toFixed(3));
      scene.classList.toggle("turning", turning);
      scene.classList.toggle("arrived", turning && current > 0.93);
      scene.classList.toggle("rest", turning && current === 1 && shown === LAST);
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
    const ask = () => {
      if (handle) return;
      if (current === clamp((window.scrollY - start) / room)) then = performance.now() - 16;
      handle = requestAnimationFrame(tick);
    };

    const load = async () => {
      const mine = ++round, folder = cut!, order = loadOrder();
      for (const bitmap of ready.values()) bitmap.close();
      ready.clear(); busy.clear(); files = []; shown = -1;
      const fetchAll = (queue: number[]) => Promise.all(Array.from({ length: 6 }, async () => {
        while (queue.length && !stopped && mine === round) {
          const i = queue.shift()!;
          try {
            const answer = await fetch(`/images/turn/${folder}/${String(i).padStart(3, "0")}.webp`);
            if (!answer.ok) continue;
            const file = await answer.blob();
            if (mine !== round) return;
            files[i] = file; dirty = true; ask();
          } catch { /* A missing frame is skipped. */ }
        }
      }));
      /* Every fourth picture is fetched for everyone, the ones in between only once the visitor scrolls. */
      await fetchAll(order.filter((i) => i % 4 === 0 || i === LAST));
      if (window.scrollY < 1) await new Promise<void>((resolve) => window.addEventListener("scroll", () => resolve(), { once: true, passive: true }));
      await fetchAll(order.filter((i) => i % 4 !== 0 && i !== LAST));
      if (!stopped && mine === round && still.current) still.current.src = `/images/turn/${folder}/end.webp`;
    };
    const resize = () => {
      const box = scene.querySelector<HTMLElement>(".try")!, plate = rig.current!.offsetWidth / 6.2;
      width = scene.clientWidth; wide = width >= 980;
      room = (track.offsetHeight - scene.offsetHeight) * 0.9;
      start = track.getBoundingClientRect().top + window.scrollY;
      const base = (parseFloat(getComputedStyle(scene).getPropertyValue("--py")) / 100) * scene.clientHeight;
      const end = base + (Math.max(...(steps[LAST].front?.c.map((corner) => corner[1]) || [0.67])) - 0.6154) * plate * 5.2;
      lowest = box.offsetTop - 26 - end;
      rig.current!.style.setProperty("--fit", String(rig.current!.offsetWidth / W));
      const fits: Cut = width / rig.current!.offsetWidth <= CUTS.t.x[1] - CUTS.t.x[0] ? "t" : "w";
      if (fits !== cut) {
        cut = fits;
        const { x, y, size } = CUTS[cut], area = { left: x[0], top: y[0], width: x[1] - x[0], height: y[1] - y[0] };
        canvas.current!.width = size[0]; canvas.current!.height = size[1];
        for (const element of [canvas.current!, still.current!]) for (const [side, value] of Object.entries(area)) element.style.setProperty(side, `${(value * 100).toFixed(3)}%`);
        if (begun) load();
      }
      size = rig.current!.offsetWidth;
      spare = Math.max(0, (size * (CUTS[cut].x[1] - CUTS[cut].x[0]) - width) / 2 - 1);
      dirty = true; ask();
    };
    let begun = false;
    const begin = () => window.setTimeout(() => { begun = true; if (!stopped) load(); }, 300);
    resize();
    if (document.readyState === "complete") begin(); else window.addEventListener("load", begin, { once: true });
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      stopped = true;
      cancelAnimationFrame(handle);
      for (const bitmap of ready.values()) bitmap.close();
      window.removeEventListener("load", begin);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", resize);
    };
  }, [rear, front, sticker]);

  return (
    <>
      <div className="rig" ref={rig}>
        <canvas ref={canvas} aria-hidden="true" />
        {/* Sharper still of the last frame, shown where the turn rests. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={still} alt="" aria-hidden="true" />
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
