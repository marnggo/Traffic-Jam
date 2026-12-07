"use client";

import { useEffect, useRef } from "react";
import { clockOf, MPH_PER_CELL_TICK } from "@/lib/sim/jams";
import type { SimulationController } from "@/lib/sim/controller";
import { beginFrame, observeCanvas } from "@/lib/render/canvas";
import { createRingRenderer, LENS_SHARE } from "@/lib/render/ringRenderer";
import { Face } from "./Face";
import type { OnFrame } from "./SimStage";
import { useUi } from "./useUi";

const HINT_CAR = 0;

interface Props {
  ctrl: SimulationController;
  onFrame: OnFrame;
  reducedMotion: boolean;
}

/** Ring road + the magnifier lens over the worst jam. Pointer: hover shows a target + tooltip, click brakes. */
export function RingCanvas({ ctrl, onFrame, reducedMotion }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const reducedRef = useRef(reducedMotion);
  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const tip = tipRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { view, disconnect } = observeCanvas(canvas);
    const ring = createRingRenderer();
    let hover = -1;
    let pointer: { x: number; y: number } | null = null;
    let held = -1; // driver under a pressed button
    let tried = false; // until the first hold, one driver wears the hover target and asks to be held (testers missed the mechanic)
    let tipText = "";
    let tipHalfW = 0;
    let lastTick = -1;
    let lastBrakes = 0;

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    const onMove = (e: PointerEvent) => {
      const [x, y] = local(e);
      if (e.pointerType !== "touch") pointer = { x, y };
      if (held >= 0) return; // the held driver keeps the tooltip until release
      hover = ring.hitTest(x, y, view.w, view.h);
      canvas.style.cursor = hover >= 0 ? "pointer" : "default";
    };
    const onLeave = () => {
      pointer = null;
      if (held < 0) hover = -1;
    };
    // Press and hold: the driver stays stopped until the button comes up. Capture keeps the hold if the pointer drifts off.
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const [x, y] = local(e);
      const id = ring.hitTest(x, y, view.w, view.h);
      if (id < 0) {
        ring.pulse(x, y, performance.now()); // a miss still answers
        return;
      }
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      tried = true;
      ctrl.hold(id); // the ripple comes from the event log below, same as the B key and replays
      held = hover = id;
      canvas.style.cursor = "grabbing";
    };
    const onUp = () => {
      if (held < 0) return;
      ctrl.release(held);
      held = -1;
      canvas.style.cursor = "pointer";
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("lostpointercapture", onUp);
    const noMenu = (e: Event) => e.preventDefault(); // a long press on touch would open the context menu
    canvas.addEventListener("contextmenu", noMenu);

    const off = onFrame((alpha, now) => {
      if (!beginFrame(ctx, view)) return;

      // ripple each brake logged at the shown tick (new taps, B presses, replays), but only the first tick of a hold
      let brakes = 0;
      const before = ctrl.eventsAt(ctrl.cur.tick - 1);
      for (const e of ctrl.eventsAt(ctrl.cur.tick)) {
        if (e.kind !== "brake") continue;
        const fresh = ctrl.cur.tick !== lastTick || brakes >= lastBrakes;
        const continuing = before.some((b) => b.kind === "brake" && b.carId === e.carId);
        if (fresh && !continuing) ring.ripple(e.carId, now);
        brakes++;
      }
      lastTick = ctrl.cur.tick;
      lastBrakes = brakes;

      const worst = ctrl.jams.clusters[0];
      // B key and the explainer demo hold drivers too; show their ring as well
      const shownHeld = held >= 0 ? held : ctrl.firstHeld();
      const target = hover >= 0 || tried ? hover : HINT_CAR;
      ring.draw(ctx, view.w, view.h, ctrl.prev, ctrl.cur, alpha, target, now, reducedRef.current, worst ? worst.centerCell : null, shownHeld, pointer);

      // tooltip follows the hovered driver; DOM, so the text stays crisp
      const car = target >= 0 ? ctrl.getCar(target) : null;
      const pt = car && ring.carPoint(target, view.w, view.h);
      if (car && pt) {
        const text =
          held === car.id
            ? `Holding car ${car.id}. Let go to release.`
            : target !== hover
              ? "Press and hold me to start a jam"
              : `Car ${car.id}, ${Math.round(car.v * MPH_PER_CELL_TICK)} mph. Hold to stop.`;
        if (text !== tipText) {
          tip.textContent = tipText = text;
          tipHalfW = tip.offsetWidth / 2;
        }
        const x = Math.min(Math.max(pt.x, tipHalfW), view.w - tipHalfW); // keep it inside the ring box
        tip.style.transform = `translate(${x}px, ${pt.y}px) translate(-50%, calc(-100% - 8px))`;
        tip.style.opacity = "1";
      } else if (tip.style.opacity !== "0") {
        tip.style.opacity = "0";
        tip.style.transform = ""; // a hidden tooltip parked off the ring would still widen the page
      }
    });

    return () => {
      off();
      disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("lostpointercapture", onUp);
      canvas.removeEventListener("contextmenu", noMenu);
      onUp();
    };
  }, [ctrl, onFrame]);

  return (
    <figure className="relative mx-auto aspect-square w-full max-w-[620px] select-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full touch-manipulation"
        role="img"
        aria-label="Ring road. Every dot is a driver going clockwise, colored by mood: white flying, light blue cruising, yellow slowing down, red stuck. Press and hold a driver to stop the car, or hold B."
        aria-describedby="jam-readout"
      />
      <Lens ctrl={ctrl} />
      <div
        ref={tipRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 rounded-full bg-plum px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-sand tabular-nums opacity-0"
      />
    </figure>
  );
}

/** Magnifier in the donut hole: who is stuck in the worst jam. The canvas draws its stem. */
function Lens({ ctrl }: { ctrl: SimulationController }) {
  const { jams } = useUi(ctrl);
  const worst = jams.clusters[0];
  const faces = worst ? Math.min(3, worst.stopped) : 1;
  const where = worst ? `at ${clockOf(worst.centerCell, ctrl.L)} o'clock` : "";
  const who = worst ? `${worst.stopped} ${worst.stopped === 1 ? "driver" : "drivers"}` : "";
  const pct = `${LENS_SHARE * 100}%`;
  return (
    <div aria-hidden="true" className="pointer-events-none">
      {/* the donut hole is narrow on phones, so the short form drops "drivers" */}
      <p
        className="absolute left-1/2 -translate-x-1/2 text-center text-xs font-semibold whitespace-nowrap text-sand sm:text-base"
        style={{ bottom: `calc(${50 + (LENS_SHARE * 100) / 2}% + 8px)` }}
      >
        {worst ? (
          <>
            <span className="sm:hidden">{worst.stopped} stuck</span>
            <span className="max-sm:hidden">{who} stuck</span> {where}
          </>
        ) : (
          "Traffic flowing freely"
        )}
      </p>
      <div
        className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-[3%] rounded-full border-[6px] border-plum bg-sand sm:border-8"
        style={{ width: pct, height: pct }}
      >
        {/* keyed by place, so the faces pop each time the worst jam moves to another hour */}
        <div key={worst ? where : "free"} className="pop flex w-full items-center justify-center gap-[3%]">
          {Array.from({ length: faces }, (_, i) => (
            <Face key={i} mood={worst ? "stuck" : "flying"} look className={`w-[26%] ${worst ? "text-tomato" : "text-plum"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
