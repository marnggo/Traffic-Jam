# 03_canvases — ring road and space-time diagram

One job: draw both canvases from the controller inside a single 60fps rAF loop, with brake-by-click and drag-to-scrub.

## Inputs
- Working: ../02_sim-core/output/handoff.md — controller API and deviations.
- Working: ../01_engine-plan/output/phase1-plan.md — sections 1 (tree), 5 (loop + interpolation), 6 (canvas math).
- Reference: ../../_shared/spec.md §1, §2.3, §2.4.

Do NOT load: `src/lib/sim/*.ts` bodies (use the API in the handoff); plan §8; stage 04.

## Process
1. `src/lib/render/canvas.ts` (DPR fit + speed ramp LUT), `ringRenderer.ts`, `spaceTimeRenderer.ts` as plain functions, no React.
2. `SimStage.tsx` owns the controller and the one rAF loop; `RingCanvas.tsx` / `SpaceTimeCanvas.tsx` handle pointer events only.
3. Minimal temporary play/pause button in `page.tsx` so it can be checked; stage 04 replaces it.

## Outputs
- handoff.md → output/ : files written, measured frame time at 75% density (DevTools Performance), known visual issues.

## Human check
`npm run dev`. Watch a jam form unprompted within ~10 s. Click a car: ripple, then a backward stripe in the diagram. Drag the diagram: the ring jumps to that tick. Set density to 75%: no dropped frames.
