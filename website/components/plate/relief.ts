/*
 * Draws a JPJePlate (or an ordinary plastic plate) as a lit relief on a canvas, so the raised characters read as metal.
 * All coordinates are millimetres on a 520 x 118 plate. Security marks are placeholders that say SAMPLE: the wording,
 * QR code and serial number are deliberately not the real ones.
 */
import { ARIAL, arialStretch, arialWidth } from "./arial";

/* "taxi" is the Teksi Madani plate: red characters and rim, and a grey strip. */
export type PlateKind = "front" | "rear" | "old" | "taxi";
/* Stroke paths for each character, 75 mm tall. */
const GL: Record<string, string> = {
  A: "M3.6 81L15 6H25L36.4 81M9.5 52H30.5",
  B: "M6 36V6H21Q32 6 32 17V23Q32 34 23 35H6M23 35Q34 37 34 48V57Q34 69 22 69H6V33",
  C: "M33.5 24V19Q33.5 6 20 6Q6 6 6 19V56Q6 69 19 69Q33.5 69 35.5 48",
  D: "M6 6H20Q34 6 34 20V55Q34 69 20 69H6Z",
  E: "M39 6H6V69H39M6 36H34",
  F: "M39 6H6V75M6 37H34",
  G: "M34 22V19Q34 6 20 6Q6 6 6 19V56Q6 69 20 69Q34 69 34 56V40H20",
  H: "M6 0V75M34 0V75M6 37H34",
  I: "M6 6H34M20 6V69M6 69H34",
  J: "M33 0V55Q33 69 19.5 69Q6 69 6 56V51",
  K: "M6 0V75M39 -6L9 46M17 33L38.6 81",
  L: "M6 0V69H39",
  M: "M6 75V6L24 46L42 6V75",
  N: "M6 75V5L34 70V0",
  O: "M6 19Q6 6 20 6Q34 6 34 19V56Q34 69 20 69Q6 69 6 56Z",
  P: "M6 75V6H20Q34 6 34 20V28Q34 42 20 42H6",
  Q: "M6 19Q6 6 20 6Q34 6 34 19V56Q34 69 20 69Q6 69 6 56ZM21 49L43 79",
  R: "M6 75V6H20Q34 6 34 20V27Q34 41 20 41H6M20 40L37 81",
  S: "M34 22V19Q34 6 20 6Q6 6 6 19V22Q6 31 14 34.5L26 40Q34 44 34 53V56Q34 69 20 69Q6 69 6 56V52",
  T: "M1 6H39M20 6V75",
  U: "M6 0V56Q6 69 20 69Q34 69 34 56V0",
  V: "M5 -6L17 69H23L35 -6",
  W: "M4.2 -6L14 68L26 24L38 68L47.8 -6",
  X: "M2.6 -6L37.4 81M37.4 -6L2.6 81",
  Y: "M1.6 -6L20 39L38.4 -6M20 39V75",
  Z: "M3 6H33V10L7 65V69H38",
  0: "M6 19Q6 6 20 6Q34 6 34 19V56Q34 69 20 69Q6 69 6 56Z",
  1: "M4 21L20 6.5H21.5V69M0 69H40",
  2: "M6 22V19Q6 6 20 6Q34 6 34 19Q34 27 28 34L7 62V69H40",
  3: "M4 6H34V12L17 33H21Q34 34 34 47V56Q34 69 20 69Q6 69 6 56V53",
  4: "M30.8 -6L6 46V55H40M29.5 36V75",
  5: "M37 6H8V33Q14 29 21 29Q34 29 34 43V55Q34 69 20 69Q6 69 6 56V53",
  6: "M31.3 -6L10 33Q6 41 6 49V55Q6 69 20 69Q34 69 34 55V49Q34 35 21 35Q12 35 8 42",
  7: "M6 17V6H34V12L14.3 81",
  8: "M20 34Q8 34 8 23V17Q8 6 20 6Q32 6 32 17V23Q32 34 20 34Q6 34 6 48V56Q6 69 20 69Q34 69 34 56V48Q34 34 20 34Z",
  9: "M8.7 81L30 42Q34 34 34 26V20Q34 6 20 6Q6 6 6 20V26Q6 40 19 40Q28 40 32 33",
};
const gw = (c: string) => (c === "M" ? 48 : c === "W" ? 52 : 40);
const mk = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
function blur(a: Float32Array, w: number, h: number, r: number) {
  r = Math.max(1, Math.round(r));
  const t = new Float32Array(a.length),
    k = 1 / (2 * r + 1);
  let s = a;
  for (let p = 0; p < 2; p++) {
    const o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) {
      let i = y * w,
        v = s[i] * (r + 1);
      for (let x = 0; x < r; x++) v += s[i + Math.min(x, w - 1)];
      for (let x = 0; x < w; x++) {
        v += s[i + Math.min(x + r, w - 1)];
        t[i + x] = v * k;
        v -= s[i + Math.max(x - r, 0)];
      }
      if (y === 0) t[0] = s[0];
    }
    for (let x = 0; x < w; x++) {
      let v = t[x] * (r + 1);
      for (let y = 0; y < r; y++) v += t[x + Math.min(y, h - 1) * w];
      for (let y = 0; y < h; y++) {
        v += t[x + Math.min(y + r, h - 1) * w];
        o[x + y * w] = v * k;
        v -= t[x + Math.max(y - r, 0) * w];
      }
    }
    s = o;
  }
  return s;
}
const ss = (a: number, b: number, x: number) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
function layout(parts: string[], x0: number, x1: number) {
  const adv = 10,
    sp = 30;
  let w = 0;
  parts.forEach((p, i) => {
    if (i) w += sp;
    [...p].forEach((c, j) => {
      w += gw(c) + (j ? adv : 0);
    });
  });
  return { w, k: Math.min(1, (x1 - x0) / w), adv, sp };
}
export function relief(parts: string[], kind: PlateKind, S: number) {
  const W = 520,
    H = 118,
    w = Math.round(W * S),
    h = Math.round(H * S),
    old = kind === "old",
    taxi = kind === "taxi",
    n = w * h;
  /* lettering mask */
  const m = mk(w, h),
    g = m.getContext("2d", { willReadFrequently: true })!;
  g.scale(S, S);
  g.lineJoin = "round";
  g.lineWidth = 11.6;
  const small = !old && parts.join("").length > 8,
    q0 = small ? 0.64 : 1,
    x0 = small ? 74 : 88,
    x1 = small ? 490 : 482,
    L = layout(parts, x0, x1 / 1 + (1 / q0 - 1) * (x1 - x0));
  L.k *= q0;
  let x = Math.max(x0, (small ? 282 : 287) - (L.w * L.k) / 2);
  /* An ordinary long plate: always 520 x 112 mm, with JPJ's 10 mm between characters, 30 mm between groups and a border of at least 10 mm. */
  const oldWidth = parts.reduce(
      (sum, p, i) => sum + (i ? 30 : 0) + [...p].reduce((t, c, j) => t + arialWidth(c) + (j ? 10 : 0), 0),
      0,
    ),
    fit = old ? Math.min(1, 500 / oldWidth) : 1,
    halfW = 260,
    halfH = old ? 56 : 59;
  if (old) {
    g.save();
    g.translate(260, 59);
    g.scale(fit, fit);
    g.translate(-oldWidth / 2, -35);
    g.lineWidth = 1.2;
    parts.forEach((p, i) => {
      if (i) g.translate(30, 0);
      [...p].forEach((c, j) => {
        if (j) g.translate(10, 0);
        const shape = new Path2D();
        shape.addPath(new Path2D(ARIAL[c] || ARIAL["0"]), new DOMMatrix([arialStretch(c), 0, 0, 1, -0.6, -0.6]));
        g.fill(shape);
        g.globalCompositeOperation = "destination-out";
        g.stroke(shape);
        g.globalCompositeOperation = "source-over";
        g.translate(arialWidth(c), 0);
      });
    });
    g.restore();
  } else
    parts.forEach((p, i) => {
      if (i) x += L.sp * L.k;
      [...p].forEach((c, j) => {
        if (j) x += L.adv * L.k;
        g.save();
        g.translate(x, 59 - 37.5 * q0);
        g.scale(L.k, q0);
        g.beginPath();
        g.rect(-4, 0, gw(c) + 8, 75);
        g.clip();
        g.stroke(new Path2D(GL[c] || GL["0"]));
        g.restore();
        x += gw(c) * L.k;
      });
    });
  if (!old) {
    g.lineWidth = 10.5;
    let q = 11;
    for (const c of "MAL") {
      g.save();
      g.translate(q, 85.5);
      g.scale(0.235, 0.2);
      g.stroke(new Path2D(GL[c]));
      g.restore();
      q += gw(c) * 0.235 + 3.4;
    }
  }
  let d: Uint8ClampedArray = g.getImageData(0, 0, w, h).data;
  const ink = new Float32Array(n);
  for (let i = 0; i < n; i++) ink[i] = d[i * 4 + 3] / 255;
  const soft = blur(ink, w, h, 0.75 * S);
  for (let i = 0; i < n; i++) ink[i] = ss(0.5 - 0.16 / Math.max(1, S / 2), 0.5 + 0.16 / Math.max(1, S / 2), soft[i]);
  const wide = blur(ink, w, h, (old ? 0.5 : 1.15) * S),
    cast: Float32Array | null = old ? blur(ink, w, h, 1.1 * S) : null;
  /* flat colour */
  const a = mk(w, h),
    c = a.getContext("2d", { willReadFrequently: true })!;
  c.scale(S, S);
  c.fillStyle = old ? "#101112" : "#e3e9f4";
  c.fillRect(0, 0, W, H);
  if (old) {
    /* Sun and impact cracks from the top right corner, running behind the letters. */
    c.save();
    c.translate(260 + halfW - 520, 59 - halfH);
    c.lineJoin = "round";
    for (const [width, colour, shift] of [
      [1.1, "#000", 0.4],
      [0.5, "#8d9294", 0],
    ] as [number, string, number][]) {
      c.lineWidth = width;
      c.strokeStyle = colour;
      c.stroke(
        new Path2D(
          `M${474 + shift} 0L470 ${12 + shift}L478 25L467 ${42 + shift}L471 56M478 25L497 ${35 + shift}L520 39M467 42L450 ${50 + shift}`,
        ),
      );
    }
    c.restore();
  }
  if (!old) {
    c.fillStyle = taxi ? "#bdbdb8" : "#a3d020";
    c.fillRect(0, 0, 53.5, H);
    /* holographic strip */
    c.save();
    c.beginPath();
    c.rect(53.5, 0, 8.6, H);
    c.clip();
    const hg = c.createLinearGradient(0, 4, 0, 114);
    [
      ["#2b2a2e", 0],
      ["#e9ded9", 0.05],
      ["#d9e3df", 0.28],
      ["#8f9a94", 0.31],
      ["#aeb6b1", 0.42],
      ["#86c9d6", 0.47],
      ["#2a292d", 0.53],
      ["#2a292d", 0.64],
      ["#eadcd6", 0.66],
      ["#e8e2f0", 0.92],
      ["#2b2a2e", 0.96],
    ].forEach(([k, o]) => hg.addColorStop(o as number, k as string));
    c.fillStyle = hg;
    c.fillRect(53, 0, 10, H);
    c.fillStyle = "rgba(38,38,44,.85)";
    c.font = "700 8.2px Inter,Arial,sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const y of [21.5, 94]) {
      c.save();
      c.translate(57.9, y);
      c.rotate(-Math.PI / 2);
      c.fillText("SAMPLE", 0, 0.4);
      c.restore();
    }
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const rg = c.createRadialGradient(57.8, 54, 0.4, 57.8, 54, 6);
    rg.addColorStop(0, "#f6dfe2");
    rg.addColorStop(0.42, "#d98a98");
    rg.addColorStop(0.58, "#e9eef0");
    rg.addColorStop(1, "rgba(160,170,165,0)");
    c.fillStyle = rg;
    c.fillRect(53, 46, 10, 16);
    c.restore();
    /* flag */
    c.save();
    c.translate(9, 16.5);
    const fw = 39,
      fh = 21;
    c.fillStyle = "#f3e9b0";
    c.fillRect(-0.5, -0.5, fw + 1, fh + 1);
    for (let i = 0; i < 14; i++) {
      c.fillStyle = i % 2 ? "#f7f3f4" : "#c4122f";
      c.fillRect(0, (i * fh) / 14, fw, fh / 14 + 0.05);
    }
    c.fillStyle = "#1b2170";
    c.fillRect(0, 0, fw / 2, (fh * 8) / 14);
    c.fillStyle = "#f5cf1f";
    c.beginPath();
    c.arc(8, 6, 4.2, 0, 7);
    c.fill();
    c.fillStyle = "#1b2170";
    c.beginPath();
    c.arc(9.4, 6, 3.5, 0, 7);
    c.fill();
    c.fillStyle = "#f5cf1f";
    c.beginPath();
    for (let i = 0; i < 28; i++) {
      const q = (i * Math.PI) / 14,
        R = i % 2 ? 1.7 : 3.3;
      c.lineTo(12.2 + Math.cos(q) * R, 6 + Math.sin(q) * R);
    }
    c.fill();
    c.restore();
    /* laser marks: placeholders, not real codes */
    c.fillStyle = "rgba(120,136,172,.5)";
    c.font = "500 6px Inter,Arial,sans-serif";
    c.fillText("SAMPLE", 448, 14.5);
    c.font = "500 7px Inter,Arial,sans-serif";
    c.fillText(kind === "rear" ? "REAR" : "FRONT", kind === "rear" ? 458 : 454, 107.5);
    c.fillStyle = "rgba(120,136,172,.42)";
    let z = 99;
    for (let y = 0; y < 15; y++)
      for (let u = 0; u < 15; u++) {
        z = (z * 1103515245 + 12345) & 0x7fffffff;
        const f = ((u < 4 || u > 10) && y < 4) || (u < 4 && y > 10);
        if (!f && z % 7 < 3) c.fillRect(491 + u * 1.2, 86 + y * 1.2, 1.15, 1.15);
      }
    c.strokeStyle = "rgba(120,136,172,.42)";
    c.lineWidth = 1.1;
    [
      [491.6, 86.6],
      [505, 86.6],
      [491.6, 100],
    ].forEach(([u, v]) => {
      c.strokeRect(u, v, 3.5, 3.5);
    });
  }
  d = c.getImageData(0, 0, w, h).data;
  /* security foil texture on the front lettering: repeats SAMPLE, not the real wording */
  let fo: Uint8ClampedArray | null = null;
  if (kind === "front") {
    const t = mk(w, h),
      e = t.getContext("2d", { willReadFrequently: true })!;
    e.scale(S, S);
    e.translate(260, 59);
    e.rotate(-0.95);
    e.font = "600 4.3px Inter,Arial,sans-serif";
    for (let y = -330, n2 = 0; y < 330; y += 6.1, n2++)
      for (let u = -340 + (n2 % 3) * 7; u < 340; u += 21) e.fillText("SAMPLE", u, y);
    fo = e.getImageData(0, 0, w, h).data;
  }
  /* height */
  const Z = new Float32Array(n),
    sd = new Float32Array(n),
    R = old ? 4 : 10;
  for (let y = 0; y < h; y++)
    for (let u = 0; u < w; u++) {
      const i = y * w + u,
        px = (u + 0.5) / S,
        py = (y + 0.5) / S,
        qx = Math.abs(px - 260) - (halfW - R),
        qy = Math.abs(py - 59) - (halfH - R),
        s = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R;
      sd[i] = s;
      let z = wide[i] * (old ? 2.6 : 1.2);
      if (old) {
        z -= ss(-1.6, 0, s) * 1.6;
      } else {
        const e = (s + 2.5) / 2.5;
        z += s > -5.2 ? 1.9 * Math.sqrt(Math.max(0, 1 - e * e * 0.92)) : 0;
        for (const hx of [18, 505]) {
          const q = Math.hypot(px - hx, py - 59);
          z -= (1 - ss(2.4, 3.5, q)) * 1.1;
        }
      }
      Z[i] = z;
    }
  const o = mk(w, h),
    O = o.getContext("2d")!,
    im = O.createImageData(w, h),
    D = im.data,
    lx = -0.42,
    ly = -0.62,
    lz = 0.66,
    fl = lz;
  let sr = 1234567;
  for (let y = 0; y < h; y++)
    for (let u = 0; u < w; u++) {
      const i = y * w + u,
        j = i * 4,
        px = (u + 0.5) / S,
        py = (y + 0.5) / S,
        s = sd[i],
        al = 1 - ss((-0.55 / S) * 2, 0.2, s);
      if (al <= 0) continue;
      const xl = u ? i - 1 : i,
        xr = u < w - 1 ? i + 1 : i,
        yu = y ? i - w : i,
        yd = y < h - 1 ? i + w : i,
        gx = (Z[xr] - Z[xl]) * S * 0.5,
        gy = (Z[yd] - Z[yu]) * S * 0.5,
        il = 1 / Math.sqrt(gx * gx + gy * gy + 1),
        nx = -gx * il,
        ny = -gy * il,
        nz = il;
      const df = Math.max(0, nx * lx + ny * ly + nz * lz) / fl,
        hx = lx,
        hy = ly,
        hz = lz + 1,
        hl = 1 / Math.hypot(hx, hy, hz),
        sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) * hl), old ? 60 : 38);
      /* soft studio reflection */
      const ry = py / 118 + ny * 1.6,
        rx = px / 520 + nx * 0.5,
        env = 0.5 + 0.5 * Math.sin((rx * 2.1 + ry * 0.55 + 0.12) * 3.1416),
        top = ss(0.75, -0.25, ry);
      let r = d[j] / 255,
        G = d[j + 1] / 255,
        b = d[j + 2] / 255,
        k = ink[i],
        amb = 0.34,
        lit,
        gl;
      sr = (sr * 16807) % 2147483647;
      const nz1 = sr / 2147483647 - 0.5;
      const rim = !old && s > -4.6 ? ss(-4.6, -4.1, s) : 0;
      if (old) {
        const sh = cast![Math.min(n - 1, Math.max(0, i - Math.round(2.2 * S) * w - Math.round(1.5 * S)))] * (1 - k);
        const win =
          ss(0.02, 0, Math.abs((((px + py * 0.75) / 520) % 1) - 0.36) - 0.085) * 0.75 +
          ss(0.01, 0, Math.abs((px + py * 0.75) / 520 - 0.505) - 0.014) * 0.6;
        r = r * (1 - k) + k * 0.97;
        G = G * (1 - k) + k * 0.97;
        b = b * (1 - k) + k * 0.96;
        const v = (amb + (1 - amb) * df) * (1 - 0.7 * sh);
        r *= v;
        G *= v;
        b *= v;
        gl = sp * (k > 0.5 ? 0.12 : 0.2) + (0.05 + 0.1 * win + 0.05 * top) * (1 - k * 0.75);
        r += gl;
        G += gl * 1.02;
        b += gl * 1.06;
      } else {
        if (k > 0 || rim > 0) {
          const hat = fo && rim === 0 && px > 64 ? (fo[j + 3] / 255) * 0.26 + 0.02 : 0,
            q = Math.max(k * (px < 54 ? 0.9 : 1), rim),
            bl = 0.028 + hat;
          r += ((taxi ? 0.86 : bl) - r) * q;
          G += ((taxi ? 0.13 : bl) - G) * q;
          b += ((taxi ? 0.1 : bl * 1.05) - b) * q;
          k = q;
        }
        lit = (amb + (1 - amb) * df) * (0.955 + 0.06 * env);
        r *= lit;
        G *= lit;
        b *= lit;
        gl = sp * (k > 0.5 ? 0.2 : 0.0) + (k > 0.5 ? 0.018 + 0.055 * env * top : 0.0) + (k <= 0.5 ? 0.018 * env : 0);
        r += gl;
        G += gl;
        b += gl;
        for (const hx2 of [18, 505]) {
          const q = Math.hypot(px - hx2, py - 59);
          if (q < 3.1) {
            const t = 1 - ss(2.6, 3.1, q),
              v = 0.1 + 0.2 * ss(-3, 3, py - 59);
            r += (v - r) * t;
            G += (v - G) * t;
            b += (v - b) * t;
          }
        }
      }
      const gr = 1 + nz1 * (old ? 0.03 : 0.032);
      D[j] = r * gr * 255;
      D[j + 1] = G * gr * 255;
      D[j + 2] = b * gr * 255;
      D[j + 3] = al * 255;
    }
  O.putImageData(im, 0, 0);
  return o;
}
