// Mood Ring road: drivers as mood-colored dots on a plum road, lerped between ticks. Plan §5–6, stage 05.
import { moodOf, type Mood } from "../sim/jams.ts";
import type { SimState } from "../sim/nagelSchreckenberg.ts";
import { MOOD_CSS, PALETTE, uiFont } from "./canvas.ts";

const TAU = Math.PI * 2;
const RIPPLE_MS = 650;
const MOODS: Mood[] = ["flying", "cruising", "slowing", "stuck"]; // paint order: stuck lands on top

/** The DOM lens overlay is LENS_SHARE of the ring's square box, centered. */
export const LENS_SHARE = 0.33;

export interface RingGeom {
  cx: number;
  cy: number;
  R: number; // lane radius
  road: number; // road width
  dot: number; // driver dot diameter
  a: number; // arc length of one cell
}

export function ringGeometry(w: number, h: number, L: number): RingGeom {
  const S = Math.min(w, h);
  const road = Math.min(48, Math.max(22, S * 0.085));
  const R = S / 2 - road / 2 - 22; // room for the clock labels outside the road
  return { cx: w / 2, cy: h / 2, R, road, dot: Math.min(12, Math.max(6, S * 0.021)), a: (TAU * R) / L };
}

/** Cell coordinate (fractional) → angle. Cell 0 is 12 o'clock, drivers go clockwise; drawn at cell centre. */
const angleOf = (x: number, L: number) => -Math.PI / 2 + (TAU * (x + 0.5)) / L;

export function createRingRenderer() {
  let drawX = new Float32Array(0); // last drawn fractional cell per car, for hit-testing
  let lastL = 1;
  let stem = NaN; // eased angle of the lens stem
  const ripples: { id: number; t0: number }[] = [];
  const pulses: { x: number; y: number; t0: number }[] = []; // presses that missed every driver
  const buckets: Record<Mood, number[]> = { flying: [], cruising: [], slowing: [], stuck: [] };
  let glow: HTMLCanvasElement | null = null;

  function glowSprite() {
    if (glow) return glow;
    glow = document.createElement("canvas");
    glow.width = glow.height = 64;
    const g = glow.getContext("2d")!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 90, 78, 0.9)");
    grad.addColorStop(1, "rgba(255, 90, 78, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return glow;
  }

  function draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    prev: SimState,
    cur: SimState,
    alpha: number,
    hover: number,
    now: number,
    reducedMotion: boolean,
    worstCell: number | null,
    held = -1,
    pointer: { x: number; y: number } | null = null,
  ) {
    const { L, vMax } = cur.params;
    const N = cur.pos.length;
    const { cx, cy, R, road, dot } = ringGeometry(w, h, L);
    lastL = L;
    if (drawX.length !== N) drawX = new Float32Array(N);
    ctx.clearRect(0, 0, w, h);

    // road
    ctx.lineWidth = road;
    ctx.strokeStyle = PALETTE.plum;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();

    // clock marks, so "stuck at 7 o'clock" maps onto the ring
    ctx.fillStyle = PALETTE.sand;
    ctx.font = uiFont(12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rl = R + road / 2 + 12;
    for (const [label, k] of [["12", 0], ["3", 1], ["6", 2], ["9", 3]] as const) {
      const th = -Math.PI / 2 + (k * TAU) / 4;
      ctx.fillText(label, cx + Math.cos(th) * rl, cy + Math.sin(th) * rl);
    }

    // lens stem: from the lens edge to the inner edge of the road, easing toward the worst jam
    if (worstCell !== null) {
      const target = angleOf(worstCell, L);
      if (Number.isNaN(stem) || reducedMotion) stem = target;
      else stem += Math.atan2(Math.sin(target - stem), Math.cos(target - stem)) * 0.12;
      const r0 = (Math.min(w, h) * LENS_SHARE) / 2;
      const r1 = R - road / 2 + 2;
      ctx.lineWidth = Math.min(8, Math.max(4, road * 0.18));
      ctx.lineCap = "round";
      ctx.strokeStyle = PALETTE.plum;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(stem) * r0, cy + Math.sin(stem) * r0);
      ctx.lineTo(cx + Math.cos(stem) * r1, cy + Math.sin(stem) * r1);
      ctx.stroke();
    } else stem = NaN;

    // positions, brake glows, mood buckets
    for (const m of MOODS) buckets[m].length = 0;
    const sprite = glowSprite();
    const gr = dot * 1.4;
    for (let i = 0; i < N; i++) {
      const d = (cur.pos[i] - prev.pos[i] + L) % L; // always forward, ≤ vMax < L
      const x = (prev.pos[i] + d * alpha) % L;
      drawX[i] = x;
      buckets[moodOf(cur.vel[i], vMax)].push(i);
      const dv = prev.vel[i] - cur.vel[i];
      if (dv > 0) {
        const th = angleOf(x, L);
        ctx.globalAlpha = 0.25 + 0.6 * (dv / vMax);
        ctx.drawImage(sprite, cx + Math.cos(th) * R - gr, cy + Math.sin(th) * R - gr, gr * 2, gr * 2);
      }
    }
    ctx.globalAlpha = 1;

    // drivers near the cursor swell, so the road visibly notices the pointer before any click
    const reach = Math.max(60, R * 0.35);
    for (const m of MOODS) {
      const b = buckets[m];
      if (!b.length) continue;
      ctx.fillStyle = MOOD_CSS[m];
      ctx.beginPath();
      for (const i of b) {
        const th = angleOf(drawX[i], L);
        const x = cx + Math.cos(th) * R;
        const y = cy + Math.sin(th) * R;
        let r = dot / 2;
        if (pointer) {
          const near = 1 - Math.hypot(x - pointer.x, y - pointer.y) / reach;
          if (near > 0) r *= 1 + 0.8 * near * near;
        }
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    }

    // a held driver gets a tomato ring for as long as the button is down
    if (held >= 0 && held < N) {
      const th = angleOf(drawX[held], L);
      const hx = cx + Math.cos(th) * R;
      const hy = cy + Math.sin(th) * R;
      ctx.beginPath();
      ctx.arc(hx, hy, dot / 2 + 7, 0, TAU);
      ctx.lineWidth = 7;
      ctx.strokeStyle = PALETTE.plum;
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = PALETTE.tomato;
      ctx.stroke();
    } else if (hover >= 0 && hover < N) {
      // hover target
      const th = angleOf(drawX[hover], L);
      const hx = cx + Math.cos(th) * R;
      const hy = cy + Math.sin(th) * R;
      ctx.beginPath();
      ctx.arc(hx, hy, dot / 2 + 6, 0, TAU);
      ctx.lineWidth = 6;
      ctx.strokeStyle = PALETTE.plum;
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PALETTE.sand;
      ctx.stroke();
    }

    // brake ripples follow their driver; reduced motion gets a fading static ring instead of an expanding one
    for (let k = ripples.length - 1; k >= 0; k--) {
      const { id, t0 } = ripples[k];
      const p = (now - t0) / RIPPLE_MS;
      if (p >= 1 || id >= N) {
        ripples.splice(k, 1);
        continue;
      }
      const th = angleOf(drawX[id], L);
      const radius = reducedMotion ? dot * 1.2 : dot * 0.8 + dot * 2.4 * (1 - (1 - p) ** 3);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(th) * R, cy + Math.sin(th) * R, radius, 0, TAU);
      ctx.globalAlpha = 1 - p;
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.tomato;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (let k = pulses.length - 1; k >= 0; k--) {
      const { x, y, t0 } = pulses[k];
      const p = (now - t0) / RIPPLE_MS;
      if (p >= 1) {
        pulses.splice(k, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(x, y, reducedMotion ? 14 : 6 + 30 * (1 - (1 - p) ** 3), 0, TAU);
      ctx.globalAlpha = 0.9 * (1 - p);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PALETTE.sand;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** Pointer in CSS px → car id, or -1. Uses the positions from the last draw. */
  function hitTest(px: number, py: number, w: number, h: number): number {
    const L = lastL;
    const g = ringGeometry(w, h, L);
    const dx = px - g.cx;
    const dy = py - g.cy;
    if (Math.abs(Math.hypot(dx, dy) - g.R) > g.road / 2 + 10) return -1;
    const x = ((((Math.atan2(dy, dx) + Math.PI / 2) % TAU) + TAU) % TAU) / TAU * L - 0.5;
    const tol = Math.max(1.5, 12 / g.a);
    let best = -1;
    let bestD = tol;
    for (let i = 0; i < drawX.length; i++) {
      let d = Math.abs(drawX[i] - x) % L;
      if (d > L / 2) d = L - d;
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Just outside the road at a car, in CSS px (tooltip anchor). */
  function carPoint(id: number, w: number, h: number): { x: number; y: number } | null {
    if (id < 0 || id >= drawX.length) return null;
    const g = ringGeometry(w, h, lastL);
    const th = angleOf(drawX[id], lastL);
    const r = g.R + g.road / 2 + 4;
    return { x: g.cx + Math.cos(th) * r, y: g.cy + Math.sin(th) * r };
  }

  function ripple(id: number, now: number) {
    ripples.push({ id, t0: now });
  }

  function pulse(x: number, y: number, now: number) {
    pulses.push({ x, y, t0: now });
  }

  return { draw, hitTest, carPoint, ripple, pulse };
}
