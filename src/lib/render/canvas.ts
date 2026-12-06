// DPR-aware canvas sizing + the Mood Ring palette. Keep in sync with the @theme tokens in globals.css.
import type { Mood } from "../sim/jams.ts";

type RGB = [number, number, number];

export const PALETTE = {
  teal: "#17705c",
  plum: "#2b1d3a",
  sand: "#f1e6da",
  tomato: "#ff5a4e",
  sun: "#ffd20a",
  sky: "#a8dde0",
  white: "#ffffff",
} as const;

/** Dot color per driver mood: stuck tomato, slowing sun, cruising sky, flying white. */
export const MOOD_CSS: Record<Mood, string> = { stuck: PALETTE.tomato, slowing: PALETTE.sun, cruising: PALETTE.sky, flying: PALETTE.white };

export const hexRGB = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

/** RGBA packed for a little-endian Uint32 view of ImageData (every browser that ships today). */
export function packRGB([r, g, b]: RGB): number {
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function mixRGB(a: RGB, b: RGB, u: number): RGB {
  return [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * u)) as RGB;
}

let uiFamily = "";
/** Canvas font strings can't read CSS variables, so resolve next/font's Rethink Sans family once. */
export function uiFont(px: number, weight = 600): string {
  if (!uiFamily) {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-rethink").trim();
    uiFamily = v ? `${v}, system-ui, sans-serif` : "system-ui, sans-serif";
  }
  return `${weight} ${px}px ${uiFamily}`;
}

export interface CanvasView {
  w: number; // CSS px
  h: number;
}

/** Keeps the backing store at device-pixel resolution. Drawing code works in CSS px via beginFrame. */
export function observeCanvas(canvas: HTMLCanvasElement): { view: CanvasView; disconnect(): void } {
  const view: CanvasView = { w: 0, h: 0 };
  const ro = new ResizeObserver(([e]) => {
    view.w = e.contentRect.width;
    view.h = e.contentRect.height;
    const dev = e.devicePixelContentBoxSize?.[0];
    const dpr = window.devicePixelRatio || 1;
    canvas.width = dev ? dev.inlineSize : Math.round(view.w * dpr);
    canvas.height = dev ? dev.blockSize : Math.round(view.h * dpr);
  });
  try {
    // Also fires when the window moves to a screen with a different DPR.
    ro.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    ro.observe(canvas); // shortcut: Safari has no device-pixel-content-box, so a DPR change alone won't resize until the next layout change
  }
  return { view, disconnect: () => ro.disconnect() };
}

/** Returns false when the canvas has no size yet. */
export function beginFrame(ctx: CanvasRenderingContext2D, view: CanvasView): boolean {
  if (!view.w || !view.h) return false;
  ctx.setTransform(ctx.canvas.width / view.w, 0, 0, ctx.canvas.height / view.h, 0, 0);
  return true;
}
