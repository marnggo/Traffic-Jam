"use client";

import { m, useReducedMotion } from "framer-motion";
import { useId, useState, type CSSProperties } from "react";
import { DENSITY_MAX, DENSITY_MIN, type SimulationController } from "@/lib/sim/controller";
import { clockOf, type Mood } from "@/lib/sim/jams";
import { P_SMOOTH } from "@/lib/sim/nagelSchreckenberg";
import { cn } from "@/lib/cn";
import { Face, MOOD_TEXT } from "./Face";
import { useUi } from "./useUi";
import { brakeNotice } from "./useKeyboardShortcuts";

type Notify = (msg: string) => void;
const pct = (v: number, lo: number, hi: number) => ({ "--pct": `${hi > lo ? ((v - lo) / (hi - lo)) * 100 : 100}%` }) as CSSProperties;

/** Teal tile, right of the ring: brake, transport, timeline. */
export function RingControls({ ctrl, notify }: { ctrl: SimulationController; notify: Notify }) {
  const ui = useUi(ctrl);
  const outline = "pill text-sand ring-2 ring-sand ring-inset hover:bg-sand/10";
  return (
    <div className="flex flex-col gap-5 text-sand">
      <h2 className="font-display text-3xl leading-tight">Press and hold any driver.</h2>
      <p className="leading-relaxed">Let go and the car drives off. The jam stays behind and keeps rolling for ages.</p>
      {/* grow: rows fill edge to edge instead of leaving one pill stranded on its own line */}
      <div className="flex flex-wrap gap-2.5 [&>*]:grow [&>*]:justify-center">
        <button type="button" className="pill bg-sun text-plum" onClick={() => (ctrl.play(), notify(brakeNotice(ctrl, ctrl.brakeRandomLeader())))}>
          Tap a random driver
        </button>
        <button type="button" className="pill bg-plum text-sand" aria-keyshortcuts="Space" onClick={() => ctrl.toggle()}>
          {ui.playing ? "Pause" : "Play"}
        </button>
        <button type="button" className={outline} aria-keyshortcuts="ArrowLeft" disabled={ui.tick <= ui.minTick} onClick={() => (ctrl.pause(), ctrl.stepBack())}>
          Back a second
        </button>
        <button type="button" className={outline} aria-keyshortcuts="ArrowRight" onClick={() => (ctrl.pause(), ctrl.stepForward())}>
          Ahead a second
        </button>
        <button type="button" className={outline} aria-keyshortcuts="R" onClick={() => (ctrl.reset(), notify("Started over with a new random seed."))}>
          Start over
        </button>
      </div>
      <label className="mt-2 flex flex-col gap-2">
        <span className="font-semibold tabular-nums">
          Second {ui.tick} of {ui.head}
        </span>
        <input
          type="range"
          className="range"
          min={ui.minTick}
          max={ui.head}
          value={ui.tick}
          style={pct(ui.tick, ui.minTick, ui.head)}
          aria-valuetext={`Second ${ui.tick} of ${ui.head}`}
          onChange={(e) => (ctrl.pause(), ctrl.seek(Number(e.target.value)))}
        />
      </label>
    </div>
  );
}

const MOODS: [Mood, string][] = [
  ["flying", "Flying"],
  ["cruising", "Cruising"],
  ["slowing", "Slowing down"],
  ["stuck", "Stuck"],
];

/** Cobalt tile: mood counts + the jam sentence. Visible text refreshes every 15 ticks; the live region only speaks on change. */
export function MoodLegend({ ctrl, notice }: { ctrl: SimulationController; notice: string }) {
  const { jams } = useUi(ctrl);
  const worst = jams.clusters[0];
  const jamKey = `${jams.clusters.length}|${worst ? clockOf(worst.centerCell, ctrl.L) : 0}`;
  // React's "adjust state on prop change" pattern: announce when the jam picture changes, not every refresh.
  const [prevKey, setPrevKey] = useState(jamKey);
  const [spoken, setSpoken] = useState("");
  if (jamKey !== prevKey) {
    setPrevKey(jamKey);
    setSpoken(jams.text);
  }
  return (
    <section aria-labelledby="moods-title" className="on-dark flex flex-col gap-5 bg-cobalt p-6 text-sand sm:p-9">
      <div className="flex flex-col gap-1.5">
        <h2 id="moods-title" className="font-display text-3xl">
          How the drivers feel
        </h2>
        <p>Every dot on the ring is a driver. Mood equals speed.</p>
      </div>
      <ul className="grid grid-cols-4 gap-3 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-4">
        {MOODS.map(([mood, label]) => (
          <li key={mood} className="flex flex-col items-center gap-1 text-center sm:flex-row sm:gap-3 sm:text-left">
            <Face mood={mood} look className={cn("size-11 shrink-0", MOOD_TEXT[mood])} />
            <span className="flex flex-col">
              {/* keyed by value: the number pops when it changes */}
              <span key={jams.moods[mood]} className="pop font-display text-3xl leading-none tabular-nums">
                {jams.moods[mood]}
              </span>
              <span className="text-sm">{label}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* 3 lines reserved: the sentence runs 2–3 lines as jams come and go, and must not shove the tiles below */}
      <p id="jam-readout" className="min-h-[3lh] font-semibold">
        {jams.text}
      </p>
      {/* screen readers hear jam changes and keyboard-action confirmations here */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {spoken}
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {notice}
      </p>
    </section>
  );
}

/** Tomato tile: the punchline switch. */
export function SmoothTile({ ctrl, notify }: { ctrl: SimulationController; notify: Notify }) {
  const { params } = useUi(ctrl);
  const reduce = useReducedMotion();
  const on = params.smooth;
  // the switch nudges for attention until the visitor has tried it once (any way: tile, S key, explainer)
  const [tried, setTried] = useState(on);
  if (on && !tried) setTried(true);
  return (
    // The whole tile toggles; the switch inside is the real, focusable control, and its click bubbles up here.
    <section
      aria-labelledby="smooth-title"
      onClick={() => (ctrl.setSmooth(!on), setTried(true), notify(`Smooth drivers ${on ? "off" : "on"}.`))}
      className={cn("group flex cursor-pointer flex-col gap-4 p-6 transition-colors duration-500 select-none sm:p-9", on ? "bg-sun" : "bg-tomato hover:bg-[#ff6e63]")}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="smooth-title" className="font-display text-3xl">
          Smooth drivers
        </h2>
        <span className={cn("relative shrink-0 rounded-full", !tried && "nudge")}>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-labelledby="smooth-title"
            aria-describedby="smooth-desc"
            aria-keyshortcuts="S"
            className="press relative block h-14 w-28 rounded-full bg-plum text-sm font-bold text-sand shadow-[0_4px_0_rgb(43_29_58/0.35)] group-hover:-translate-y-0.5"
          >
            <span aria-hidden="true" className={cn("absolute top-1/2 -translate-y-1/2", on ? "left-4" : "right-4")}>
              {on ? "On" : "Off"}
            </span>
            <m.span
              aria-hidden="true"
              className={cn("absolute top-1.5 left-1.5 size-11 rounded-full transition-colors", on ? "bg-sun" : "bg-sand")}
              animate={{ x: on ? 56 : 0 }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
            />
          </button>
        </span>
      </div>
      <p id="smooth-desc" className="leading-relaxed">
        Drivers watching past the car ahead, leaving a little room. Flip the switch and watch the knots come undone.
      </p>
      <p aria-hidden="true" className="min-h-[2lh] font-semibold">
        {on ? "Watch the red clear. Switch off to bring the jams back." : "Tap anywhere here to flip the switch."}
      </p>
    </section>
  );
}

/** Sky tile: the three sliders. */
export function TuneTile({ ctrl }: { ctrl: SimulationController }) {
  const ui = useUi(ctrl);
  const { smooth, pDawdle } = ui.params;
  const density = Math.round(ui.density * 100);
  const dawdle = Math.round(pDawdle * 100);
  return (
    <section aria-labelledby="tune-title" className="flex flex-col gap-5 bg-sky p-6 sm:p-9">
      <h2 id="tune-title" className="font-display text-3xl">
        Tune the road
      </h2>
      <Slider label="Traffic density" value={`${density}%, ${ui.N} drivers`} hint="Changing density starts a fresh run." min={DENSITY_MIN * 100} max={DENSITY_MAX * 100} current={density} onChange={(v) => ctrl.setDensity(v / 100)} />
      <Slider
        label="Hesitation"
        value={smooth ? `${Math.round(P_SMOOTH * 100)}%` : `${dawdle}%`}
        hint={smooth ? "Smooth drivers barely hesitate." : "Chance a driver randomly eases off every second."}
        min={0}
        max={50}
        current={dawdle}
        disabled={smooth}
        onChange={(v) => ctrl.setDawdle(v / 100)}
      />
      <Slider label="Playback speed" value={`${ui.tickHz}× real time`} hint="One step is one simulated second." min={4} max={30} current={ui.tickHz} onChange={(v) => ctrl.setTickHz(v)} />
    </section>
  );
}

function Slider(props: { label: string; value: string; hint: string; min: number; max: number; current: number; disabled?: boolean; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {props.label}
        </label>
        <span className="text-sm font-semibold tabular-nums">{props.value}</span>
      </div>
      <input
        id={id}
        type="range"
        className="range range-plum"
        min={props.min}
        max={props.max}
        value={props.current}
        disabled={props.disabled}
        style={pct(props.current, props.min, props.max)}
        aria-describedby={`${id}-hint`}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
      <p id={`${id}-hint`} className="text-sm">
        {props.hint}
      </p>
    </div>
  );
}
