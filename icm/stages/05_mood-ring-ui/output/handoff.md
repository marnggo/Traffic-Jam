# Stage 05 handoff — Mood Ring UI

Status: DONE, awaiting human check. 2026-11-29.

## What changed

| File | Change |
|---|---|
| `src/app/globals.css` | Variation A tokens (pink, sun, teal, cobalt, tomato, sky, plum, sand); `.pill`, chunky `.range` / `.range-plum`; `.on-dark` sand focus ring; `kbd` |
| `src/app/layout.tsx` | Fredoka 600 (display) + Rethink Sans (UI) replace Geist / Geist Mono / Newsreader |
| `src/app/page.tsx` | pink hero tile and plum footer, passed into `SimStage` as props (both stay server-rendered) |
| `src/components/SimStage.tsx` | gutterless mosaic grid; `LazyMotion` + `m`; phones show hero then ring first |
| `src/components/RingCanvas.tsx` | lens overlay over the worst jam (faces + label); plum tooltip; tooltip resets when hidden |
| `src/components/Tiles.tsx` | new: `RingControls`, `MoodLegend` (readout + live regions), `SmoothTile`, `TuneTile` |
| `src/components/Footprints.tsx` | new; replaces `SpaceTimeCanvas.tsx` (sideways, drag on x) |
| `src/components/Explainer.tsx` | sunshine tile; the face changes per step |
| `src/components/Face.tsx`, `useUi.ts` | new: the Figma Face as inline SVG; shared `useSyncExternalStore` hook |
| `src/lib/render/canvas.ts` | Mood palette (`PALETTE`, `MOOD_CSS`), `uiFont`; old paper ramp removed |
| `src/lib/render/ringRenderer.ts` | mood dots on a plum road; lens stem eases toward the worst jam; tomato brake glows; clock labels |
| `src/lib/render/spaceTimeRenderer.ts` | time → x, cell → y; plum ground; "Second N" chip; `xToTick` |
| `src/lib/sim/jams.ts` | `moodOf`, `moods` counts; clusters sorted worst-first (most stopped); plain-sentence readout |
| deleted | `Controls.tsx`, `JamReadout.tsx`, `SpaceTimeCanvas.tsx` |

## Checks

| Check | Result |
|---|---|
| `npm test` / `tsc` / `eslint` / `npm run build` | 8/8 (test 8 updated for the new sentences and mood counts) · clean · clean · static build OK |
| Desktop 1440 (Playwright) | matches the Figma frame. Ring with live lens ("6 drivers stuck at 12 o'clock"), legend counts, footprints growing left to right |
| Mobile 375 | hero → ring → explainer → legend → smooth → footprints → tune → footer; no sideways scroll |
| Hover / click | tooltip "Car 36, 84 mph. Click to brake."; pointer cursor; click logs the brake |
| Keys | Space pauses; →→← steps; B "Car 58 braked at 3 o'clock."; S flips the switch (`aria-checked`) and announces; R restarts at second 0 |
| axe 4 (WCAG 2.2 AA + best practice, desktop) | 0 violations, 38 passes. Incomplete: lens label over the canvas (sand on teal, 4.8:1) and the arrow key cap |
| JS for `/` (production, gzip) | 222 KB, down from 243. Our chunk is 51 KB including Framer Motion; the rest is the Next/React runtime |

## Follow-up: press and hold (2026-11-29)

- **Pressing a driver holds them.** They stay at speed 0 every step until the button comes up. Pointer capture keeps the hold if the mouse drifts off the ring. Holding B does the same to a random top-speed driver. `controller.hold/release/isHeld` logs one brake event per held step, so scrubbing back replays the hold exactly (test 7b).
- **Feedback while holding:** a tomato ring around the driver, a "Holding car N. Let go to release." tooltip, and a grabbing cursor. Only the first tick of a hold ripples, live or replayed.
- **Touch:** long-press no longer opens the context menu on the ring. If the browser takes the gesture for a scroll, it sends pointercancel, which releases the hold.
- **Checked with real mouse input:** car 56 stayed in place for a 2.1 s hold, 11 drivers queued behind it, and it was back to 84 mph within 0.6 s of release.

## Deviations from the Figma sample

- **Teal is #17705C, not #1F8A70.** Sand body text on the original only reached 3.4:1.
- **Tiles the sample left out**, needed to keep stage 04 behavior:
  - the explainer stepper (in the sunshine tile, replacing the static mascot);
  - "Tune the road" sliders (sky tile);
  - the keyboard footer (plum).
- **Extra controls:** "Start over" sits next to the transport pills. The timeline label reads "Second N of M".
- **Jam footprints** live inside the app's 600-second window. In the first minutes only the left part is filled, and it grows rightward.

## Known issues

- At load all drivers start at speed 0, so for the first 15 ticks (~1 s) the legend shows "75 stuck" while the readout says "Free flow". The report refreshes every 15 ticks.
- Mood faces on the cobalt tile: tomato on cobalt is only about 1.9:1. The text label under each face carries the meaning.
- `framer-motion` costs roughly 30 KB gzip for one switch knob and the step fade. CSS transitions could replace it, but spec §1 asks for it.
- Not measured: real fps with the tab visible, Lighthouse, and a screen-reader pass.

## Human check

Open the app beside the Figma "Variation A" frames. Click a driver, drag the footprints, flip Smooth drivers, then run through Space, ←/→, B, S and R.

## Follow-up: portfolio pass (2026-12-06)

- **Credit:** hero byline "Designed and built by Marn" with a GitHub button (github.com/marnggo) and a website button. `WEBSITE_URL` in `src/app/page.tsx` is empty, so it shows "Website coming soon" until a URL is pasted in.
- **How it's built:** new `HowItsBuilt.tsx` (sand tile before the footer): six engineering notes plus the `seek()` snippet.
- **Opens mid-jam:** `SimStage` pre-runs `WINDOW` (600) ticks, so the footprints start full. The controller now refreshes the jam report every tick for the first 15, which fixes the "75 stuck / Free flow" known issue after a reset.
- **Footprints:** stacked layout, 2:1 canvas (3:2 on phones), pink tile, dashed hover line with a "Jump to second N" chip.
- **Explainer:** arriving on "One tap is enough" holds a random driver for 1.6 s. The ring draws a hold ring for any held driver (B key and demo too, not only the pointer).
- **Responsiveness:** drivers swell near the cursor; a press that misses every driver sends a sand pulse; faces lean toward the cursor (`data-look`, `Alive.tsx`); every press drops a burst of mood dots; pills lift on hover and press onto their shadow; slider thumbs grow; legend numbers and lens faces pop when they change; the Smooth tile turns sun when on; the hero headline words settle in on load. Reduced motion turns all of it off.
- **Fixes:** transport pills fill their rows on phones; `minmax(0,1fr)` grid columns stop wide content from widening the mobile page; default Next favicon replaced by `icon.svg` (sun face).
- Checks: tsc, eslint, 9/9 tests, `next build` clean. Verified in the browser at 1440 and 375. Not measured: real fps and Lighthouse.
