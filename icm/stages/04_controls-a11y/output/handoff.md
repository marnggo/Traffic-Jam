# Stage 04 handoff — explainer, controls, readout, keyboard

Status: DONE, awaiting human check. 2026-11-29.

## Files written

| File | What |
|---|---|
| `src/components/Explainer.tsx` | 4-step stepper. Each step can drive the sim (restart · tap a car · Smooth Drivers on/off). Framer Motion transitions; a plain fade under reduced motion |
| `src/components/Controls.tsx` | transport (step back · play/pause · step forward · reset), native timeline slider, Smooth Drivers `role="switch"`, sliders for density / hesitation / playback speed with hints |
| `src/components/JamReadout.tsx` | 4-cell telemetry strip, the jam sentence (`#jam-readout`), two polite live regions (jam changes; action confirmations) |
| `src/components/useKeyboardShortcuts.ts` | the keymap below, plus `brakeNotice()` |
| `src/components/SimStage.tsx` | layout: explainer \| instrument panel (sticky explainer at `lg`; sim first on phones); `TempControls` removed |
| `src/app/page.tsx` | editorial header, footer with keyboard legend and credits |
| `src/app/layout.tsx`, `globals.css` | Newsreader serif added; color tokens `paper panel ink muted rule crimson cyan`; global focus ring; `kbd` style |
| `src/lib/cn.ts` | `cn()` = clsx + tailwind-merge |
| touched from stage 03 | `RingCanvas.tsx`: ripples now come from the event log, tooltip clamped, canvas `aria-describedby="jam-readout"`. `ringRenderer.ts`: labels no longer clip on small canvases. `canvas.ts`: label color darkened to the muted token |

## Keyboard map as shipped

| Key | Action | Notes |
|---|---|---|
| `Space` | play / pause | defers to native activation on a focused button, link or switch |
| `←` / `→` | pause and step one tick | defers to the slider when a slider has focus |
| `B` | brake a random car at the current top speed | announced: "Car 3 tapped its brakes at 2 o'clock." |
| `S` | toggle Smooth Drivers | announced |
| `R` | reset with a new random seed | announced |

Letters are ignored with a modifier key held, on auto-repeat, and while typing in a text field.

## Checks

| Check | Result |
|---|---|
| Keys | Space toggles; → → ← went 193 → 195 → 194; B, S, R act and announce; Space on a focused button doesn't double-fire |
| Tab order / focus ring | visible 2 px ink ring; disabled buttons skipped |
| axe-core 4 (WCAG 2.0/2.1/2.2 A+AA + best practice) on the dev page | **0 violations, 40 passes**. One "incomplete": the `← →` key cap has no letters for axe to test contrast on (it is ink on panel) |
| Layout | 1024 px: explainer \| panel, canvases stacked (container query). Phone (375 px): header → sim → explainer |
| `npm test` / `tsc` / `eslint` / `npm run build` | 8/8 · clean · clean · static build OK |
| Initial JS for `/` (production, gzip) | 243 KB (773 KB raw) |

**Lighthouse was not run.** The sandbox blocks the CLI from launching a browser (`spawn UNKNOWN` with Playwright's Chromium; no Chrome or Edge installed). The axe pass covers the engine behind Lighthouse's accessibility score. Performance, best-practices and SEO scores are still unmeasured.

## Deviations from the plan

1. **Ring canvas label.** It keeps a static description and points `aria-describedby` at the readout, instead of rewriting `aria-label` every 15 ticks.
2. **Ripples come from the event log**, not the click handler. Clicks, `B`, the explainer button, and taps being replayed after a scrub all ripple the same way.
3. **Tailwind theme fix.** Color tokens moved into a plain `@theme` block. Inside `@theme inline` none of them were generated (`bg-ink`, `text-muted`, … were missing from the CSS).
4. **Phone order.** On phones the sim is shown before the explainer (CSS `order`), so motion is visible without scrolling. DOM order stays explainer → sim, so phone Tab order runs from the explainer below to the sim above.
5. **Hesitation slider** is disabled while Smooth Drivers is on (it would have no effect), with a hint saying why.

## Open items

- **Lighthouse** (perf, best practices, SEO) needs a run outside the sandbox: `npm run build && npx next start`, then Lighthouse in Chrome DevTools.
- **243 KB gzip of JS** is heavy for a one-page explainer. The first lever is Framer Motion `LazyMotion` + `m` (it only animates a switch knob and step fades), or dropping it for CSS transitions.
- The jam live region speaks whenever the jam count or the largest jam's clock position changes. At high density that can be every 1–2 s. If it is chatty in NVDA, announce on count change only.
- Still open from stage 03: no real fps measurement; the pink glow band at 75% density; Safari DPR-only resize.
- `public/*.svg` from the scaffold are unused.

## Human check

1. Unplug the mouse and do everything from the keyboard: Tab to the explainer, run each step, then Space, ←/→, B, S, R.
2. Turn on NVDA or Narrator and listen to the readout for a minute at 25% and at 60%.
3. Run Lighthouse on the production build and paste the scores here.
