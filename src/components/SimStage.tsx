"use client";

import { LazyMotion, domAnimation, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SimulationController, WINDOW } from "@/lib/sim/controller";
import { Alive } from "./Alive";
import { Explainer } from "./Explainer";
import { Footprints } from "./Footprints";
import { RingCanvas } from "./RingCanvas";
import { MoodLegend, RingControls, SmoothTile, TuneTile } from "./Tiles";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

/** alpha: 0..1 progress from ctrl.prev to ctrl.cur. */
export type FrameFn = (alpha: number, now: number) => void;
export type OnFrame = (fn: FrameFn) => () => void;

/** Owns the controller and the single rAF loop; canvases subscribe with onFrame. Plan §5. */
export function SimStage({ hero, footer }: { hero: ReactNode; footer: ReactNode }) {
  // Fixed first seed: every visitor sees the same jam form, and SSR matches the client.
  // Pre-run a full history window so the page opens mid-jam with the footprints already full of streaks.
  const [ctrl] = useState(() => {
    const c = new SimulationController({ seed: 1 });
    for (let i = 0; i < WINDOW; i++) c.stepForward();
    return c;
  });
  const reducedMotion = useReducedMotion() ?? false;
  const [notice, setNotice] = useState("");
  useKeyboardShortcuts(ctrl, setNotice);
  const subs = useRef(new Set<FrameFn>());
  const onFrame = useCallback<OnFrame>((fn) => {
    subs.current.add(fn);
    return () => {
      subs.current.delete(fn);
    };
  }, []);

  useEffect(() => {
    // WCAG 2.2.2: with reduced motion the sim waits for the visitor to press play.
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) ctrl.play();
    const frameSubs = subs.current;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let wasPlaying = false;
    const frame = (now: number) => {
      const dt = Math.min(now - last, 250); // tab-switch guard
      last = now;
      const tickMs = 1000 / ctrl.tickHz;
      let alpha = 1; // paused: show the exact tick
      if (ctrl.playing) {
        if (!wasPlaying) acc = tickMs; // step at once, or the first frame would snap back to prev
        acc += dt;
        let n = 0;
        while (acc >= tickMs && n < 4) {
          ctrl.stepForward();
          acc -= tickMs;
          n++;
        }
        if (n === 4) acc = 0; // drop the backlog instead of spiralling
        alpha = acc / tickMs;
      }
      wasPlaying = ctrl.playing;
      for (const fn of frameSubs) fn(alpha, now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ctrl]);

  return (
    // LazyMotion + m keeps Framer Motion to the small DOM-animation feature set.
    <LazyMotion features={domAnimation} strict>
      <Alive />
      {/* gutterless tile mosaic; phones show the moving ring right after the headline */}
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)]">
        <div className="max-lg:order-[-2]">{hero}</div>
        <Explainer ctrl={ctrl} notify={setNotice} />
        <section aria-label="Simulation" className="on-dark grid items-center gap-8 bg-teal p-6 max-lg:order-[-1] sm:p-10 lg:row-span-2 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-10">
          <RingCanvas ctrl={ctrl} onFrame={onFrame} reducedMotion={reducedMotion} />
          <RingControls ctrl={ctrl} notify={setNotice} />
        </section>
        <MoodLegend ctrl={ctrl} notice={notice} />
        <SmoothTile ctrl={ctrl} notify={setNotice} />
        <Footprints ctrl={ctrl} onFrame={onFrame} />
        <TuneTile ctrl={ctrl} />
        <div className="lg:col-span-2">{footer}</div>
      </div>
    </LazyMotion>
  );
}
