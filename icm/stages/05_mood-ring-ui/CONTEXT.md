# 05_mood-ring-ui — reskin the app as Variation A

One job: rebuild the UI in the "Mood Ring" direction the owner picked in Figma, keeping every behavior from stages 02–04.

## Inputs
- Reference: Figma file `vYAlyrCNlW0EIN7PAQlyOZ`, page "Variations", section "Variation A: Mood Ring". It has a desktop and a mobile frame, a notes card, and Face / Pill / Toggle components.
- Working: ../04_controls-a11y/output/handoff.md — the keyboard map, live regions and a11y rules that must survive.
- Reference: ../../_shared/spec.md §2.3–2.5.

Do NOT load: Variations B and C; the stage 01 plan's palette and type (superseded); `src/lib/sim/controller.ts` internals.

## Process
1. Tokens and fonts: Fredoka for display, Rethink Sans for UI; the A palette with contrast-checked text pairs.
2. Sim lib: mood buckets (stuck 0, slowing 1–2, cruising 3–4, flying 5); "worst jam" = most stopped; readout written as plain sentences.
3. Renderers:
   - the ring becomes mood dots on a plum road, with a lens stem pointing at the worst jam;
   - the space-time diagram turns sideways ("jam footprints", time → right).
4. Components:
   - a gutterless tile mosaic;
   - the explainer moves into the sunshine tile, its face changing per step;
   - the legend holds the readout;
   - extra tiles for the sliders and the footer.
5. Verify: tests, typecheck, lint and build; the browser at desktop and mobile; keyboard shortcuts; axe.

## Outputs
- handoff.md → output/

## Human check
Open the app beside the Figma frames. Does it feel like A? Click a driver, drag the footprints, flip Smooth drivers, and run through the keyboard shortcuts.
