# 04_controls-a11y — explainer, controls, readout, keyboard

One job: wrap the canvases in the editorial explainer with full controls, the live jam readout, and keyboard shortcuts at WCAG 2.1 AA.

## Inputs
- Working: ../03_canvases/output/handoff.md
- Working: ../01_engine-plan/output/phase1-plan.md — sections 7 (jam readout), 9 (keyboard + a11y).
- Reference: ../../_shared/spec.md §1 (aesthetic), §2.5.

Do NOT load: renderer internals; plan §3–6 unless a control needs a controller method the handoff doesn't list.

## Process
1. `Explainer.tsx` stepper header (3–4 short steps; each step can set sim state, e.g. "now tap the brakes").
2. `Controls.tsx`: play/pause, step, native range scrubber, density, dawdle, tick speed, Smooth Drivers switch. Framer Motion only for UI, gated by `useReducedMotion()`.
3. `JamReadout.tsx`: visible readout updates every 15 ticks; `aria-live="polite"` announces only on change of state.
4. `useKeyboardShortcuts.ts` per plan §9.
5. Lighthouse run on `npm run build && npm start`.

## Outputs
- handoff.md → output/ : files written, Lighthouse scores, keyboard map as shipped, a11y issues still open.

## Human check
Unplug the mouse: do everything with keys. Turn on NVDA/Narrator: the readout makes sense. Lighthouse performance and accessibility scores are in the handoff.
