# Product spec — "Why Traffic Jams Happen for No Reason"

Source of truth, as written by the project owner. Stages cite sections by number (§1, §2.3 …).

An interactive, 60fps playable simulation of phantom traffic waves using the Nagel–Schreckenberg cellular automaton, designed to turn an invisible emergent system into a crystal-clear visual experience in under 10 seconds.

## §0 Inspiration

Directly inspired by `raftviz`, a browser visualizer for the Raft consensus protocol, known for:
1. Deterministic step-through playback (pause, scrub backward/forward, replay exact states).
2. Interactive fault injection (click to crash nodes / partition, watch cascades).
3. Engineering rigor (60fps GPU-composited Canvas with dozens of nodes, Lighthouse 99, WCAG 2.1 AA keyboard + screen reader).

We apply that interaction architecture to cars on a closed circular ring road: scrub time backward, click any car to slam its brakes ("crash a node"), watch backward-propagating shockwaves on the ring and on a live space-time diagram at the same time.

## §1 Tech stack & conventions

- Next.js (App Router), TypeScript strict, Tailwind CSS.
- Two synchronized HTML5 2D canvases, `devicePixelRatio`-aware, one `requestAnimationFrame` loop, locked 60fps with 200+ cars.
- Framer Motion (with `useReducedMotion()`), `lucide-react`, `clsx`, `tailwind-merge`.
- Aesthetic: high-craft editorial explainer meets precision telemetry instrument (Explorable Explanations / Bret Victor / Distill.pub / Linear). High-contrast speed ramp (emerald/cyan at free flow → amber → crimson when stopped), `tabular-nums` readouts, restrained responsive controls.

## §2 Core simulation & architecture (2-day MVP)

Simulation core is pure, deterministic, decoupled from React.

### §2.1 Deterministic NaSch engine — `src/lib/sim/nagelSchreckenberg.ts`
- Closed 1D ring of `L` cells (e.g. 300), `N` cars, `density = N/L` adjustable 10%–75%.
- Seeded PRNG (Mulberry32), seeded per tick by `(baseSeed + tick)` so re-simulating from any snapshot is 100% identical.
- Four rules per tick: (1) accelerate `v = min(v+1, vMax)`; (2) safe gap `v = min(v, gapToNextCar - 1)`; (3) dawdle with probability `pDawdle`: `v = max(v-1, 0)`; (4) move `pos = (pos + v) % L`.
- "Smooth Drivers" toggle: calmer rules (lower `pDawdle`, look-ahead gap damping / adaptive-cruise behavior) so existing shockwaves visibly dissolve in real time.

### §2.2 Time-travel history & user perturbations
- Compact snapshots every `K` ticks (e.g. 5), ~600 ticks of history, plus a log of brake events `{ tick, carId }`.
- Scrubbing restores the nearest snapshot and deterministically fast-forwards, replaying any brake events up to that tick.

### §2.3 "Tap the brakes" (fault injection)
- Hovering a car on the ring shows a crisp target ring and tooltip "Click to tap brakes".
- Clicking forces its velocity to 0 on the current tick, flashes a subtle shockwave ripple, records the intervention so the user can rewind and replay their own tap.

### §2.4 Synchronized dual-canvas visualization
- Left — circular ring road: sub-tick interpolated positions (lerp `prevPos → pos` by tick-accumulator alpha) so cars glide at 60fps while ticks run at 10–15 Hz. Color by `v / vMax`; subtle brake-light flare when decelerating.
- Right — live space-time (T–X) diagram: one row per tick, one column per cell `0..L`. Stopped/slow cars are dark crimson, revealing backward-sloping jam stripes.
- Cross-scrubbing: click/drag on the diagram jumps the timeline to that tick and highlights the row with a horizontal crosshair.

### §2.5 Accessibility & keyboard
- Live semantic jam detector every ~15 ticks, screen-reader-friendly: e.g. "Phantom jam active at 3 o'clock · 16 cars stopped · Avg speed 14 mph" or "Free flow · 0 jams".
- Keys: `Space` play/pause · `←`/`→` step 1 tick when paused · `B` brake a random lead car in free flow · `S` toggle Smooth Drivers · `R` reset.

## §3 Execution protocol

1. Phase 1 — engine, snapshot architecture & canvas math plan. Inspect the directory; propose file tree, `Car` / `SimSnapshot` / `BrakeEvent` types, Mulberry32 + snapshot fast-forward logic, sub-tick interpolation math. Wait for approval.
2. Phase 2 — install `framer-motion`, `lucide-react`, `clsx`, `tailwind-merge`; implement `nagelSchreckenberg.ts` and `SimulationController` (play/pause, tick speed, density, Smooth Drivers, brake injection, scrubbing); unit sanity check.
3. Phase 3 — DPR-scaled ring canvas (hover/click hit-testing, brake glow) and space-time canvas (click-to-scrub crosshair).
4. Phase 4 — scrolly/stepper explainer header, density & dawdle controls, Smooth Drivers toggle, live o'clock telemetry readout, keyboard bindings.
