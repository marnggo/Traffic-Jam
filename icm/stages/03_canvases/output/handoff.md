# Stage 03 handoff — the two canvases

Status: DONE, awaiting human check. 2026-11-29.

## Files written

| File | What |
|---|---|
| `src/lib/render/canvas.ts` | `observeCanvas` (ResizeObserver, `device-pixel-content-box`), `beginFrame`, speed ramp (`RAMP`, `rampRGB`, `packRGB`, `mixRGB`), palette constants, `monoFont` |
| `src/lib/render/ringRenderer.ts` | `createRingRenderer()` → `draw`, `hitTest`, `carPoint`, `ripple`; `ringGeometry` |
| `src/lib/render/spaceTimeRenderer.ts` | `createSpaceTimeBuffer(L)` (is a `TimelineListener`), `drawSpaceTime`, `yToTick` |
| `src/components/SimStage.tsx` | owns the controller (seed 1) and the single rAF loop; exports `FrameFn`/`OnFrame`; **temporary** `TempControls` |
| `src/components/RingCanvas.tsx` | hover target + DOM tooltip, click → `ctrl.brake` + ripple |
| `src/components/SpaceTimeCanvas.tsx` | pointer down/drag → `ctrl.pause()` + `ctrl.seek`; clock-position axis labels |
| `src/app/page.tsx`, `layout.tsx`, `globals.css` | bare page, real title/description, paper theme, Geist as body font |
| `.claude/launch.json` | `dev` → `npm run dev` for the preview pane |

## How the pieces connect (what stage 04 builds on)

- `SimStage` runs the loop and calls every `onFrame` subscriber with `(alpha, now)` once per frame. Canvases subscribe in an effect, so React never re-renders per frame.
- Loop rules from plan §5:
  - at most 4 catch-up ticks per frame;
  - `alpha = 1` while paused;
  - when play resumes, the loop steps immediately so the picture doesn't jump back one tick.
- UI that needs sim state reads `useSyncExternalStore(ctrl.subscribe, ctrl.getUiState, ctrl.getUiState)`, as `TempControls` does.
- Stage 04 replaces `<TempControls>` in `SimStage.tsx` with the real `Controls`, readout and explainer. The `ctrl` instance lives in `SimStage`, so either pass it down or lift it to a context there.

## Verified in the preview browser (pane hidden, so no fps reading; see below)

| Check | Result |
|---|---|
| Jam forms unprompted | yes. At 25%, readout says "4 phantom jams · 19 cars stopped" by t = 75 (≈6 s); stripes slope backward in the diagram |
| Hover a car | target ring + tooltip "Car #20 · 67 mph · Click to tap brakes" |
| Click a car | crimson ripple; a new jam appeared at 3 o'clock and drew its own backward stripe |
| Drag the diagram | pauses and seeks (t = 69 / 134); ring shows the pre-tap state; future rows veiled; crosshair + `t = 69` label |
| Smooth Drivers | 24 stopped / 29 mph → 0 stopped / 63 mph within 30 ticks |
| 75% density | renders 225 cars; near-gridlock as expected |
| Frame cost at 75% | JS per rAF callback (sim step + both canvases): **median 0.40 ms, p95 0.50 ms, max 0.50 ms**, 46 samples, DPR 1.25 |
| Mobile 375 px | canvases stack, stay sharp |
| Console errors | none |
| `npm test` / `tsc` / `eslint` / `npm run build` | 8/8 · clean · clean · static build OK |

**Not measured:** real frame rate and raster/composite time. The preview pane was hidden, which throttles rAF to a few fps, so the 0.4 ms covers JS only. The 60 fps check needs a DevTools Performance recording in a visible window.

## Deviations from the plan

1. **Jam detector** (`jams.ts`, a stage 02 file): a cluster now needs at least one stopped car. In smooth mode, slow 3-car platoons read as "2 phantom jams · 0 cars stopped". Tests still 8/8.
2. **Cars are radial ticks on a dial**, not rounded rects. At about 5 px per cell, a rect along the road is unreadable. A tick 10–22 px across the road reads like a gauge and fits the telemetry look.
3. **Both canvases sit on the paper ground.** The ramp was darkened so every stop is ≥ 3:1 against paper (WCAG 1.4.11), and stopped is the darkest color. The scaffold's dark mode was removed, because the canvas palette assumes paper. Stage 04 owns any dark theme.
4. **Brake flare also fires on random dawdles** (any `v` drop). That is the honest picture, since a dawdle is a tiny brake tap, and it is the story the explainer tells.
5. **Dragging the diagram pauses playback.** This was left open in stage 02.
6. **`monoFont()`** was added because canvas font strings can't read the `--font-geist-mono` CSS variable.

## Known issues

- The tooltip is not clamped to the viewport. On narrow screens a car near 3 o'clock pushes it off the right edge.
- The diagram scales 600 rows into the canvas height with nearest-neighbor. Below 600 px tall, some rows are skipped. That's fine for stripes, but an isolated single tick can vanish.
- Safari has no `device-pixel-content-box`, so a DPR-only change (window dragged to another screen) re-sharpens on the next resize.
- At 75% density the overlapping brake glows form a pink band. It is legible, but stage 04 may want to cap glow alpha by density.

## Human check

Run `npm run dev` with the window visible. Then:
1. Watch a jam form unprompted.
2. Click a car and look for the ripple, then a backward stripe on the diagram.
3. Drag the diagram and check that the ring follows.
4. Set density to 75% and record 5 s in DevTools → Performance. Frames should stay at 60 fps with no long tasks.
