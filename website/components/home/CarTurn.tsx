"use client";
import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { Plate } from "@/components/plate/Plate";
import { StickerText } from "@/components/plate/StickerText";
import { pin, type Corners } from "@/components/plate/pin";
import { turnPainter } from "./turn-gl";
import path from "@/data/car-turn.json";

/*
 * Scroll-driven turn of the hero car, from the rear to the front. The car is a set of rendered pictures; turn-gl.ts draws
 * every position in between. The plates and the windscreen sticker are live and pinned to their corners (data/car-turn.json,
 * two steps for each picture, in fractions of the full 6.2 x 5.2 picture). There are two cuts of the same pictures, each
 * holding only what its screens show: "w" for wide screens and "t" for tall ones. Small copies of all pictures load after the
 * page, spread over the whole turn first, and are always there to draw from; sharp ones load once the visitor scrolls and take
 * over as the car slows down. Nothing sharp goes to the graphics chip while the car moves fast.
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
/* Pictures, half as many as the steps in the data. */
const SHOTS = LAST / 2;
const AHEAD = 4, KEEP = 11, DECODERS = 2;
/* Browsers keep the pictures for a year (next.config.mjs), so raise this number whenever any file in public/images/turn changes. */
const VERSION = 2;
/* Seconds the car takes to catch up with the scroll position: less under a finger, which already moves smoothly. Top speed in steps a second: above about 240 the car visibly skips. */
const GLIDE = { finger: 0.11, wheel: 0.18 }, TOP = { finger: 230, wheel: 200 };
/* Motion blur, as a share of the way the car moves in one frame. Film cameras use a half. */
const SHUTTER = 0.5;
/* Detail of the drawing for devices that can't keep up, and the seconds a frame may take before that is tried. */
const DETAIL = [1, 0.75, 0.56], TIGHT = 0.023;
/* Speeds between which the picture changes from small to sharp, and the seconds the change takes. */
const FAST = 44, SLOW = 30, FADE = 0.2;
const TOUCHES = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
const BOX = { rear: [1040, 236], front: [1040, 236], sticker: [1000, 500] } as const;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ramp = (from: number, to: number, value: number) => clamp((value - from) / (to - from));
const smooth = (value: number) => value * value * (3 - 2 * value);
/*
 * Scroll position to frame. The plates are the point, so the curve lingers on the rear and the front and passes the side
 * faster, but evenly enough that the car does not skip.
 */
const sweep = (value: number) => value ** 2.4 / (value ** 2.4 + (1 - value) ** 2.4);
const frameAt = (value: number) => (0.3 * value + 0.7 * sweep(value)) * LAST;

/* The scroll position that belongs to a frame: frameAt, backwards. */
const placeOf = (frame: number) => {
  let low = 0, high = 1;
  for (let i = 0; i < 22; i++) { const middle = (low + high) / 2; if (frameAt(middle) < frame) low = middle; else high = middle; }
  return (low + high) / 2;
};

/* Sharp pictures of the two ends first, because that is where the car is slow. */
const sharpOrder = Array.from({ length: SHOTS + 1 }, (_, i) => i).sort((i, j) => Math.min(i, SHOTS - i) - Math.min(j, SHOTS - j));
/* Small pictures spread over the whole turn first, then the gaps, so that an early scroll already finds a car to show. */
const COARSE = 8;
const smallOrder = [...new Set([0, SHOTS, ...[COARSE, 4, 2, 1].flatMap((gap) => Array.from({ length: Math.ceil(SHOTS / gap) }, (_, i) => i * gap))])];
/* Sharp pictures of the two resting places. Once on the graphics chip they stay, so that arriving there costs nothing. */
const ENDS = [0, 1, SHOTS, SHOTS - 1];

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
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!scene || !track || !canvas.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const painter = connection?.saveData ? null : turnPainter(canvas.current, path.field);
    /* Without the turn there is nothing to scroll through, so the extra height goes too. */
    if (!painter) { track.classList.add("flat"); return; }

    const hand = window.matchMedia("(pointer: coarse)").matches ? "finger" : "wheel", glide = GLIDE[hand], top = TOP[hand];
    let cut: Cut | undefined, files: (Blob | undefined)[] = [], round = 0, mapped = false, dead = false;
    const small = new Map<number, WebGLTexture>(), sharp = new Map<number, WebGLTexture>(), decoded = new Map<number, ImageBitmap>(), waiting = new Map<number, ImageBitmap>(), busy = new Set<number>();
    let stopped = false, handle = 0, then = 0, current = 0, speed = 0, position = 0, quick = false, fine = 0, rush = 0, blur = 0, drawn = "";
    /* How long frames take while the car moves fast, and the detail chosen from that. */
    let pace: number[] = [], usual = 1 / 60, level = 0, before = 0, decided = false;
    /* Measured once per resize, not on every frame. */
    let room = 1, start = 0, width = 0, wide = true, lowest = 0, below = 238;

    /* Decode the sharp pictures around the car, and those of both ends while it rests. */
    const decode = () => {
      const heading = speed < 0 ? -1 : 1, near = position / 2;
      if (quick) return;
      const first = heading > 0 ? Math.floor(near) : Math.ceil(near);
      const list = [first, first + heading, first - heading];
      for (let k = 2; k <= AHEAD; k++) list.push(first + k * heading);
      if (!speed) list.push(...ENDS);
      for (const i of list) {
        if (busy.size >= DECODERS) return;
        const file = files[i];
        if (!file || sharp.has(i) || decoded.has(i) || busy.has(i)) continue;
        const mine = round;
        busy.add(i);
        createImageBitmap(file).then((bitmap) => {
          if (stopped || mine !== round) return bitmap.close();
          decoded.set(i, bitmap);
          ask();
        }, () => { if (mine === round) files[i] = undefined; }).finally(() => { if (mine === round) { busy.delete(i); decode(); } });
      }
    };
    /* Hand pictures to the graphics chip: small ones a few at a time, one sharp one a frame and none while the car moves fast. The sharp ones furthest away go, except those of the ends. */
    const store = () => {
      for (const [i, bitmap] of [...waiting].slice(0, speed ? 1 : 4)) { waiting.delete(i); small.set(i, painter.upload(bitmap)); }
      if (quick) return;
      const here = position / 2, away = (i: number) => Math.abs(i - here);
      const next = [...decoded.keys()].sort((i, j) => away(i) - away(j))[0];
      if (next === undefined) return;
      sharp.set(next, painter.upload(decoded.get(next)!));
      decoded.delete(next);
      for (;;) {
        const loose = [...sharp.keys()].filter((i) => !ENDS.includes(i));
        if (loose.length <= KEEP - ENDS.length) break;
        const far = loose.reduce((i, j) => (away(i) > away(j) ? i : j));
        painter.drop(sharp.get(far)!);
        sharp.delete(far);
      }
    };
    /* Pin the live plates and the sticker for a position, which may lie between two steps. */
    const place = (frame: number) => {
      const low = Math.floor(frame), part = frame - low, one = steps[low], two = steps[Math.min(LAST, low + 1)];
      for (const [name, ref] of [["rear", rear], ["front", front], ["sticker", sticker]] as const) {
        const element = ref.current, spot = one[name], after = part ? two[name] : spot;
        if (!element) continue;
        element.style.visibility = spot && after ? "visible" : "hidden";
        if (!spot || !after) continue;
        element.style.transform = pin(BOX[name][0], BOX[name][1], spot.c.map(([x, y], i) => [(x + (after.c[i][0] - x) * part) * W, (y + (after.c[i][1] - y) * part) * H]) as Corners);
        const glow = `brightness(${(0.62 + 0.32 * spot.f ** 0.5).toFixed(2)})`;
        if (element.style.filter !== glow) element.style.filter = glow;
      }
    };
    /* False while there is nothing to draw from yet. */
    const draw = (time: number) => {
      if (dead) return false;
      const pair = Math.min(SHOTS - 1, Math.floor(position / 2)), one = small.get(pair), two = small.get(pair + 1), t = position / 2 - pair;
      if (!one || !two || !mapped) {
        /* Still loading: show the nearest picture there is, as it is, with the plates where that picture has them. */
        const best = [...small.keys()].reduce((i, j) => (Math.abs(i - position / 2) <= Math.abs(j - position / 2) ? i : j), Infinity);
        if (Math.abs(best - position / 2) > COARSE / 2) return drawn !== "";
        const only = small.get(best)!, state = `only ${best}`;
        fine = 0;
        if (state !== drawn) { painter.paint(Math.min(best, SHOTS - 1), best === SHOTS ? 1 : 0, [only, only], null, 0, 0); place(best * 2); drawn = state; }
        return true;
      }
      const a = sharp.get(pair), b = sharp.get(pair + 1), high: [WebGLTexture, WebGLTexture] | null = a && b ? [a, b] : t === 0 && a ? [a, a] : t === 1 && b ? [b, b] : null;
      fine = !high ? 0 : clamp(fine + (quick ? -time : time) / FADE);
      const state = `${position.toFixed(3)} ${fine.toFixed(2)} ${blur.toFixed(2)}`;
      if (state !== drawn) { painter.paint(pair, t, [one, two], high, fine * (1 - rush), blur); place(position); drawn = state; }
      return true;
    };
    /* Draw no more dots than the screen shows, and only the part of the picture that is on it. */
    const fit = () => {
      const { x, size } = CUTS[cut!], whole = rig.current!.offsetWidth, share = Math.min(1, (whole * (x[1] - x[0]) * (window.devicePixelRatio || 1)) / size[0]) * DETAIL[level];
      const edge = (side: number) => clamp((0.5 + (side * width) / whole / 2 - x[0]) / (x[1] - x[0]));
      painter.setSize(Math.round(size[0] * share), Math.round(size[1] * share), edge(-1), edge(1));
      drawn = "";
    };
    /* After a turn that stuttered, try less detail. If that doesn't help, the drawing was not the reason: go back and leave it. */
    const judge = () => {
      if (pace.length < 12 || decided) { if (pace.length < 12) pace = []; return; }
      const middle = pace.sort((a, b) => a - b)[pace.length >> 1];
      pace = [];
      if (before && middle > before * 0.85) { level--; decided = true; }
      else if (middle > TIGHT && level < DETAIL.length - 1) { level++; before = middle; }
      else { decided = level > 0; return; }
      fit();
    };
    /*
     * One flick ends on the front view, however strong it is; the next one carries straight on. So the stop has no set length:
     * it only outlasts the flick that brought the car round. Links, keys and the scroll bar are never held up.
     */
    const page = document.documentElement;
    let armed = false, paused = false, finger = false, wheeled = 0, touched = 0, guard = 0;
    /* A trackpad keeps sending ever smaller steps after the fingers have left it. Steps that grow again are a new flick. */
    let trail: [number, number][] = [], quiet = 0, rising = 0, least = 0, began = 0, peak = 0, low = 0, last = 0, same = 0, stuckAt = -1, carry = false, released = 0, lapsed = false;
    const resume = () => { window.clearInterval(guard); paused = false; page.classList.remove("pause"); };
    const pause = () => {
      const end = start + room * 1.1, byTouch = touched > wheeled;
      began = performance.now(); paused = true; peak = low = 0; same = quiet = rising = 0; least = Infinity;
      page.classList.toggle("barred", window.innerWidth > page.clientWidth);
      page.classList.add("pause");
      /* Setting the position also ends a swipe that is still rolling. */
      window.scrollTo({ top: Math.min(window.scrollY, end), behavior: "instant" });
      guard = window.setInterval(() => {
        const held = performance.now() - began;
        /* Counted in rounds, not in time, so that a busy moment is not taken for the end of the flick. */
        quiet++;
        if (!byTouch && quiet > 9) lapsed = true;
        if (byTouch ? !finger && held > 120 : quiet > 9 || (same > 3 && held > 600) || held > 7000) resume();
      }, 20);
    };
    const onWheel = (event: WheelEvent) => {
      const now = performance.now(), fresh = now - wheeled > 150, step = Math.abs(event.deltaY);
      wheeled = now;
      same = step === last ? same + 1 : 0;
      last = step;
      quiet = 0;
      /* Speed over the last moment rather than single steps, which vary with how busy the page is. */
      const before = trail.length ? event.timeStamp - trail[trail.length - 1][0] : 0;
      trail = [...trail.filter(([time]) => event.timeStamp - time < 140), [event.timeStamp, step]];
      const pace = (trail.reduce((sum, [, size]) => sum + size, 0) * 16) / Math.max(140, before);
      /* On a busy device the steps of one flick can arrive late. If it was only that, stop again. */
      if (lapsed && !paused) {
        lapsed = false;
        if (before < 150 && event.deltaY > 0 && step <= least * 1.25 + 2 && now - began < 7000 && window.scrollY < start + room * 1.25) pause();
      }
      if (paused) {
        peak = Math.max(peak, pace);
        low = pace > peak * 0.6 ? peak : Math.min(low, pace);
        least = Math.min(least, step);
        /* Bigger steps as well as a faster pace: steps that merely arrive in a bunch are not a new flick. */
        rising = pace > low * 1.45 + 4 && step > least * 1.25 + 2 ? rising + 1 : 0;
        /* Up again, a new flick, or the last whisper of the old one. */
        if (event.deltaY < 0 || (low < peak * 0.6 && (rising > 1 || pace < 2))) { resume(); stuckAt = window.scrollY; released = now; }
        return;
      }
      /* A browser may ignore the rest of a flick that began during the stop. Then it is carried on from here. */
      if (fresh) { stuckAt = -1; carry = false; }
      else if (stuckAt >= 0 && now - released > 50) { carry = window.scrollY === stuckAt; stuckAt = -1; }
      if (carry) window.scrollBy({ top: event.deltaY * (event.deltaMode === 1 ? 16 : 1), behavior: "instant" });
    };
    const onTouch = (event: TouchEvent) => {
      finger = event.touches.length > 0;
      touched = performance.now();
      if (event.type === "touchstart" && paused) resume();
    };
    const byOther = () => { wheeled = touched = 0; if (paused) resume(); };
    const tick = (now: number) => {
      handle = 0;
      if (stopped) return;
      const target = clamp((window.scrollY - start) / room), goal = frameAt(target);
      /* Critically damped spring with a top speed: the car eases into motion and out of it, whatever the steps of the scroll wheel. */
      const time = clamp((now - then) / 1000, 0.004, 0.05), omega = 2 / glide, reach = top * glide;
      const gap = Math.min(reach, Math.max(-reach, position - goal)), aim = position - gap;
      const pull = (speed + omega * gap) * time, decay = Math.exp(-omega * time);
      usual += (time - usual) * 0.2;
      then = now;
      speed = (speed - omega * pull) * decay;
      position = Math.min(LAST, Math.max(0, aim + (gap + pull) * decay));
      const settled = Math.abs(position - goal) < 0.02 && Math.abs(speed) < 0.5;
      if (settled) { position = goal; speed = 0; }
      current = settled ? target : placeOf(position);
      quick = Math.abs(speed) > (quick ? SLOW : FAST);
      if (quick) pace.push(time);
      else if (settled) judge();
      /* Fades in with speed, so that slow scrolling stays clear. Speed is in steps, two to a picture. */
      rush = smooth(ramp(SLOW, 2 * FAST, Math.abs(speed)));
      blur = SHUTTER * (Math.abs(speed) / 2) * Math.min(usual, 1 / 30) * rush;
      decode();
      store();
      const turning = draw(time) && current > 0.004;
      const style = scene.style;
      const drop = Math.min(wide ? 54 : 0, lowest) * smooth(ramp(0.55, 1, current));
      /* The front view sits a little lower on wide screens, to clear the heading, but always stops short of the input box. */
      style.setProperty("--drop", `${drop.toFixed(2)}px`);
      style.setProperty("--intro", (1 - ramp(0.01, 0.12, turning ? current : 0)).toFixed(3));
      style.setProperty("--outro", ramp(0.9, 1, turning ? current : 0).toFixed(3));
      scene.classList.toggle("turning", turning);
      /* The number box takes clicks whenever it can be seen. */
      scene.classList.toggle("away", turning && current > 0.09 && current < 0.93);
      scene.classList.toggle("arrived", turning && current > 0.93);
      scene.classList.toggle("rest", turning && current === 1);
      if (turning && current > 0.85 && sticker.current && card.current && line.current) {
        const from = sticker.current.getBoundingClientRect(), frame = scene.getBoundingClientRect();
        const x = from.left + from.width / 2 - frame.left, y = from.top + from.height / 2 - frame.top;
        const left = wide ? Math.min(width - 230, x + 190) : width / 2 - 68, top = wide ? y - 34 : below;
        card.current.style.left = `${left}px`;
        card.current.style.top = `${top}px`;
        for (const [name, value] of [["x1", x], ["y1", y], ["x2", wide ? left : left + 60], ["y2", wide ? top + 48 : top + 60]] as const) line.current.setAttribute(name, value.toFixed(1));
      }
      if (target < 0.6) armed = true;
      else if (target === 1 && armed) {
        armed = false;
        if (turning && (now - wheeled < 400 || now - touched < 2500)) pause();
      }
      if (!settled || decoded.size || waiting.size || (fine > 0 && fine < 1)) ask();
    };
    const ask = () => {
      if (handle) return;
      if (!speed) then = performance.now() - 16;
      handle = requestAnimationFrame(tick);
    };

    const load = async () => {
      const mine = ++round, folder = `/images/turn/${cut!}`, gone = () => stopped || mine !== round;
      for (const texture of [...small.values(), ...sharp.values()]) painter.drop(texture);
      for (const bitmap of [...decoded.values(), ...waiting.values()]) bitmap.close();
      small.clear(); sharp.clear(); decoded.clear(); waiting.clear(); busy.clear(); files = []; drawn = ""; fine = 0;
      const get = async (address: string) => { const answer = await fetch(`${address}?v=${VERSION}`, { priority: "low" }); if (!answer.ok) throw new Error(address); return answer.blob(); };
      const each = (queue: number[], job: (i: number) => Promise<void>, lanes = 6) => Promise.all(Array.from({ length: lanes }, async () => {
        while (queue.length && !gone()) { try { await job(queue.shift()!); } catch { /* A missing picture is skipped. */ } }
      }));
      const name = (i: number) => `${String(i).padStart(3, "0")}.webp`;
      const sharpen = (queue: number[]) => each(queue, async (i) => { const file = await get(`${folder}/${name(i)}`); if (!gone()) { files[i] = file; ask(); } });
      const fill = (queue: number[], lanes?: number) => each(queue, async (i) => {
        const bitmap = await createImageBitmap(await get(`${folder}/lo/${name(i)}`));
        if (gone()) return bitmap.close();
        waiting.set(i, bitmap);
        ask();
      }, lanes);
      /* A first few across the whole turn while the page finishes, all asked for at once so that a busy page does not hold them up; the rest after it. */
      const first = Math.ceil(SHOTS / COARSE) + 1;
      const early = fill(smallOrder.slice(0, first), first);
      /* The motion map comes after the first pictures, which are smaller. Until it is there the car goes from picture to picture. */
      const field = mapped ? Promise.resolve() : get("/images/turn/field.png")
        .then((file) => createImageBitmap(file, { colorSpaceConversion: "none", premultiplyAlpha: "none" }))
        .then((map) => { if (stopped || mapped) return map.close(); painter.setField(map); mapped = true; ask(); })
        .catch(() => { dead = !mapped; ask(); });
      await Promise.all([ready, early, field]);
      if (gone() || dead) return;
      await fill(smallOrder.slice(first));
      /* The sharp pictures only for those who scroll. */
      if (window.scrollY < 1) await new Promise<void>((resolve) => window.addEventListener("scroll", () => resolve(), { once: true, passive: true }));
      if (!gone() && still.current) still.current.src = `${folder}/end.webp?v=${VERSION}`;
      await sharpen([...sharpOrder]);
    };
    const resize = () => {
      const box = scene.querySelector<HTMLElement>(".try")!, plate = rig.current!.offsetWidth / 6.2;
      width = scene.clientWidth; wide = width >= 980;
      room = (track.offsetHeight - scene.offsetHeight) * 0.8;
      /* Where the hero is taller than the screen, the turn starts once its lower part is in view. */
      start = track.getBoundingClientRect().top + window.scrollY + Math.max(0, scene.offsetHeight - window.innerHeight);
      const words = scene.querySelector<HTMLElement>(".arrival")!;
      below = words.offsetTop + words.offsetHeight + 12;
      const base = (parseFloat(getComputedStyle(scene).getPropertyValue("--py")) / 100) * scene.clientHeight;
      const end = base + (Math.max(...(steps[LAST].front?.c.map((corner) => corner[1]) || [0.67])) - 0.6154) * plate * 5.2;
      lowest = box.offsetTop - 26 - end;
      rig.current!.style.setProperty("--fit", String(rig.current!.offsetWidth / W));
      const fits: Cut = width / rig.current!.offsetWidth <= CUTS.t.x[1] - CUTS.t.x[0] ? "t" : "w";
      if (fits !== cut) {
        cut = fits;
        const { x, y } = CUTS[cut], area = { left: x[0], top: y[0], width: x[1] - x[0], height: y[1] - y[0] };
        painter.setArea({ x, y });
        for (const element of [canvas.current!, still.current!]) for (const [side, value] of Object.entries(area)) element.style.setProperty(side, `${(value * 100).toFixed(3)}%`);
        if (begun) load();
      }
      fit(); ask();
    };
    let begun = false;
    /* The first few pictures wait only for the photo the page opens on. */
    const begin = () => { if (!begun && !stopped) { begun = true; load(); } };
    const ready = new Promise<void>((resolve) => { if (document.readyState === "complete") resolve(); else window.addEventListener("load", () => resolve(), { once: true }); });
    const photo = scene.querySelector<HTMLImageElement>(".bgi");
    resize();
    /* Not before the page has been painted once. */
    const soon = () => requestAnimationFrame(() => window.setTimeout(begin, 60));
    if (!photo || photo.complete) soon(); else photo.addEventListener("load", soon, { once: true });
    ready.then(soon);
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    for (const name of TOUCHES) window.addEventListener(name, onTouch, { passive: true });
    window.addEventListener("click", byOther);
    window.addEventListener("keydown", byOther);
    window.addEventListener("resize", resize);
    const again = () => { drawn = ""; ask(); };
    /* If the graphics chip drops the drawing, the still picture underneath shows instead. */
    const lost = () => { dead = true; again(); };
    document.addEventListener("visibilitychange", again);
    canvas.current.addEventListener("webglcontextlost", lost);
    return () => {
      document.removeEventListener("visibilitychange", again);
      stopped = true;
      cancelAnimationFrame(handle);
      for (const texture of [...small.values(), ...sharp.values()]) painter.drop(texture);
      for (const bitmap of [...decoded.values(), ...waiting.values()]) bitmap.close();
      photo?.removeEventListener("load", soon);
      resume();
      window.removeEventListener("scroll", ask);
      window.removeEventListener("wheel", onWheel);
      for (const name of TOUCHES) window.removeEventListener(name, onTouch);
      window.removeEventListener("click", byOther);
      window.removeEventListener("keydown", byOther);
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
