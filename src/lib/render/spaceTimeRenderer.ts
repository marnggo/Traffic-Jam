// "Jam footprints": the space-time diagram on its side. One column per tick (time → right), one row per
// cell; a WINDOW-column ring buffer, one column painted per new tick. Plan §6, stage 05.
import { WINDOW, type TimelineListener } from "../sim/controller.ts";
import { moodOf } from "../sim/jams.ts";
import type { SimState } from "../sim/nagelSchreckenberg.ts";
import { PALETTE, hexRGB, mixRGB, packRGB, uiFont } from "./canvas.ts";

export interface SpaceTimeBuffer extends TimelineListener {
  canvas: HTMLCanvasElement;
  L: number;
}

const PLUM = hexRGB(PALETTE.plum);
// Jams pop: stuck and slowing at full strength, moving drivers fade into the plum.
const COLOR = {
  stuck: packRGB(hexRGB(PALETTE.tomato)),
  slowing: packRGB(hexRGB(PALETTE.sun)),
  cruising: packRGB(mixRGB(hexRGB(PALETTE.sky), PLUM, 0.45)),
  flying: packRGB(mixRGB(hexRGB(PALETTE.white), PLUM, 0.78)),
};

export function createSpaceTimeBuffer(L: number): SpaceTimeBuffer {
  const canvas = document.createElement("canvas");
  canvas.width = WINDOW;
  canvas.height = L;
  const ctx = canvas.getContext("2d")!;
  const col = new ImageData(1, L);
  const px = new Uint32Array(col.data.buffer);
  const ground = packRGB(PLUM);
  let head = -1;

  const clear = () => {
    ctx.fillStyle = PALETTE.plum;
    ctx.fillRect(0, 0, WINDOW, L);
    head = -1;
  };
  clear();

  return {
    canvas,
    L,
    row(s: SimState) {
      px.fill(ground);
      for (let i = 0; i < s.pos.length; i++) px[s.pos[i]] = COLOR[moodOf(s.vel[i], s.params.vMax)];
      ctx.putImageData(col, s.tick % WINDOW, 0);
      head = Math.max(head, s.tick);
    },
    truncate(afterTick: number) {
      if (afterTick < 0) return clear();
      ctx.fillStyle = PALETTE.plum;
      for (let t = afterTick + 1; t <= head; t++) ctx.fillRect(t % WINDOW, 0, 1, L);
      head = Math.min(head, afterTick);
    },
  };
}

export function drawSpaceTime(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  buf: SpaceTimeBuffer,
  cur: number,
  minTick: number,
  head: number,
  hoverX: number | null = null,
) {
  const colW = w / WINDOW;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = PALETTE.plum;
  ctx.fillRect(0, 0, w, h);

  // unwrap the ring buffer: oldest tick on the left
  const count = head - minTick + 1;
  const start = minTick % WINDOW;
  const first = Math.min(count, WINDOW - start);
  ctx.drawImage(buf.canvas, start, 0, first, buf.L, 0, 0, first * colW, h);
  if (count > first) ctx.drawImage(buf.canvas, 0, 0, count - first, buf.L, first * colW, 0, (count - first) * colW, h);

  const xCur = (cur - minTick) * colW;
  if (cur < head) {
    // the known future after a scrub-back is veiled
    ctx.fillStyle = "rgba(43, 29, 58, 0.62)";
    ctx.fillRect(xCur + colW, 0, (head - cur) * colW, h);
  }

  const x = Math.round(xCur + colW / 2) + 0.5;
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, h);
  ctx.stroke();

  chip(ctx, x, w, 8, `Second ${cur}`, PALETTE.sun);

  // hover preview: where a click would land
  if (hoverX !== null) {
    const t = xToTick(hoverX, w, minTick, head);
    if (t !== cur) {
      const hx = Math.round((t - minTick) * colW + colW / 2) + 0.5;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = PALETTE.sand;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.restore();
      chip(ctx, hx, w, h - 30, `Jump to second ${t}`, PALETTE.sand);
    }
  }
}

function chip(ctx: CanvasRenderingContext2D, x: number, w: number, y: number, label: string, fill: string) {
  ctx.font = uiFont(12, 700);
  const tw = ctx.measureText(label).width + 16;
  const lx = x + tw + 8 > w ? x - tw - 6 : x + 6;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(lx, y, tw, 22, 11);
  ctx.fill();
  ctx.fillStyle = PALETTE.plum;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, lx + 8, y + 11.5);
}

export function xToTick(x: number, w: number, minTick: number, head: number): number {
  return Math.min(head, Math.max(minTick, minTick + Math.floor((x / w) * WINDOW)));
}
