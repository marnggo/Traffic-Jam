"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SimulationController } from "@/lib/sim/controller";
import type { Mood } from "@/lib/sim/jams";
import { cn } from "@/lib/cn";
import { Face } from "./Face";
import { brakeNotice } from "./useKeyboardShortcuts";

interface Step {
  face: Mood;
  title: string;
  body: ReactNode;
  /** Arriving on this step holds a random driver briefly, so the payoff doesn't depend on reading the instructions. */
  demo?: boolean;
  action?: { label: (smooth: boolean) => string; run: (ctrl: SimulationController, smooth: boolean) => string };
}

const STEPS: Step[] = [
  {
    face: "slowing",
    title: "No villain here.",
    body: "Every driver follows the same four rules: speed up, don't hit the car ahead, sometimes hesitate, move. Line the cars up perfectly evenly and jams still show up within seconds. Go on, try.",
    action: { label: () => "Start over, evenly spaced", run: (ctrl) => (ctrl.reset(), ctrl.play(), "Started over, evenly spaced.") },
  },
  {
    face: "stuck",
    title: "The jam drives backward.",
    body: "Cars crawl out the front of a jam while fresh cars pile into the back, so the jam creeps against the traffic. Down in the footprints, every red streak leans the wrong way. Strange, right?",
  },
  {
    face: "cruising",
    title: "One tap is enough.",
    body: (
      <>
        A driver just got stopped for a second and a half. See the red ring on the road? The wave lasts far longer than the brake did. Now press and hold any driver, or hold{" "}
        <kbd>B</kbd>.
      </>
    ),
    demo: true,
    action: { label: () => "Tap a random driver", run: (ctrl) => (ctrl.play(), brakeNotice(ctrl, ctrl.brakeRandomLeader())) },
  },
  {
    face: "flying",
    title: "Smooth drivers fix the whole mess.",
    body: "Drivers watching past the car ahead and leaving room soak up the wave instead of passing the wave back. Past about half density, even smooth drivers can't save the day.",
    action: {
      label: (smooth) => (smooth ? "Switch smooth drivers off" : "Switch smooth drivers on"),
      run: (ctrl, smooth) => (ctrl.setSmooth(!smooth), ctrl.play(), `Smooth drivers ${smooth ? "off" : "on"}.`),
    },
  },
];

const navBtn = "inline-flex size-11 items-center justify-center rounded-full ring-2 ring-plum ring-inset transition-colors hover:bg-plum/10 disabled:opacity-35";

/** Sunshine tile: a four-step walkthrough whose mascot face changes with the step. */
export function Explainer({ ctrl, notify }: { ctrl: SimulationController; notify: (msg: string) => void }) {
  const [i, setI] = useState(0);
  const smooth = useSyncExternalStore(ctrl.subscribe, () => ctrl.getUiState().params.smooth, () => false);
  const reduce = useReducedMotion();
  const step = STEPS[i];
  const [visited, setVisited] = useState(false); // the first render is not a visit

  useEffect(() => {
    if (!visited || !step.demo) return;
    ctrl.play();
    const id = ctrl.brakeRandomLeader();
    if (id < 0) return;
    ctrl.hold(id);
    notify(brakeNotice(ctrl, id));
    const t = setTimeout(() => ctrl.release(id), 1600);
    return () => {
      clearTimeout(t);
      ctrl.release(id);
    };
  }, [visited, step, ctrl, notify]);
  const go = (k: number) => (setVisited(true), setI(k));

  return (
    <section aria-labelledby="explainer-title" className="flex h-full flex-col gap-5 bg-sun p-6 sm:p-9">
      <h2 id="explainer-title" className="sr-only">
        How it works, step {i + 1} of {STEPS.length}
      </h2>
      <div className="flex min-h-[19rem] flex-col">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={i}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center gap-4">
              <Face mood={step.face} look className="size-20 shrink-0" />
              <p className="font-semibold">
                Step {i + 1} of {STEPS.length}
              </p>
            </div>
            <h3 className="font-display text-3xl leading-tight">{step.title}</h3>
            <p className="leading-relaxed">{step.body}</p>
            {step.action && (
              <div>
                <button type="button" className="pill mt-1 bg-plum text-sand" onClick={() => notify(step.action!.run(ctrl, smooth))}>
                  {step.action.label(smooth)}
                </button>
              </div>
            )}
          </m.div>
        </AnimatePresence>
      </div>

      <nav aria-label="Explainer steps" className="mt-auto flex items-center gap-3">
        <button type="button" className={navBtn} aria-label="Previous step" disabled={i === 0} onClick={() => go(i - 1)}>
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <ol className="flex gap-1">
          {STEPS.map((s, k) => (
            <li key={s.title}>
              <button type="button" aria-label={`Step ${k + 1}: ${s.title}`} aria-current={k === i ? "step" : undefined} onClick={() => go(k)} className="flex size-7 items-center justify-center">
                <span className={cn("h-2 rounded-full bg-plum transition-all", k === i ? "w-6" : "w-2 opacity-35")} />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className={navBtn} aria-label="Next step" disabled={i === STEPS.length - 1} onClick={() => go(i + 1)}>
          <ArrowRight className="size-5" aria-hidden />
        </button>
      </nav>
    </section>
  );
}
