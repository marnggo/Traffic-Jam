"use client";

import { useEffect, useRef } from "react";
import type { SimulationController } from "@/lib/sim/controller";
import { beginFrame, observeCanvas } from "@/lib/render/canvas";
import { createSpaceTimeBuffer, drawSpaceTime, xToTick } from "@/lib/render/spaceTimeRenderer";
import type { OnFrame } from "./SimStage";

/** Jam footprints (sideways space-time diagram). Pointer down/drag pauses and seeks; the keyboard twin is the timeline slider. */
export function Footprints({ ctrl, onFrame }: { ctrl: SimulationController; onFrame: OnFrame }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { view, disconnect } = observeCanvas(canvas);
    const buf = createSpaceTimeBuffer(ctrl.L);
    ctrl.setTimelineListener(buf);
    ctrl.replayTimeline((s) => buf.row(s)); // paint history that existed before this mount

    let hoverX: number | null = null;
    const localX = (e: PointerEvent) => e.clientX - canvas.getBoundingClientRect().left;
    const seekTo = (e: PointerEvent) => ctrl.seek(xToTick(localX(e), view.w, ctrl.minTick, ctrl.head));
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      ctrl.pause();
      seekTo(e);
    };
    const onMove = (e: PointerEvent) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        hoverX = null; // while dragging, the sun line is the cursor
        seekTo(e);
      } else if (e.pointerType !== "touch") hoverX = localX(e);
    };
    const onLeave = () => (hoverX = null);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    const off = onFrame(() => {
      if (!beginFrame(ctx, view)) return;
      drawSpaceTime(ctx, view.w, view.h, buf, ctrl.cur.tick, ctrl.minTick, ctrl.head, hoverX);
    });

    return () => {
      off();
      disconnect();
      ctrl.setTimelineListener(null);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [ctrl, onFrame]);

  return (
    <section aria-labelledby="footprints-title" className="flex flex-col gap-6 bg-pink p-6 sm:p-10">
      <div className="flex flex-col gap-2 xl:flex-row xl:items-end xl:justify-between xl:gap-10">
        <h2 id="footprints-title" className="font-display text-4xl">
          Jam footprints
        </h2>
        <p className="max-w-xl leading-relaxed">
          Time runs left to right, one column per second. Every red streak is a jam sliding backward against the traffic. Click or drag anywhere to jump through time.
        </p>
      </div>
      <canvas
        ref={canvasRef}
        className="aspect-[2/1] max-h-[26rem] w-full cursor-crosshair touch-none rounded-3xl max-sm:aspect-[3/2]"
        role="img"
        aria-label="Jam footprints: a space-time diagram of the last 600 seconds. Red and yellow streaks are stopped and slow drivers, slanting against the direction of travel."
      />
    </section>
  );
}
