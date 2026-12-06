# Why Traffic Jams Happen for No Reason — ICM workspace

Builds a 60fps interactive Nagel–Schreckenberg phantom-jam explainer (Next.js + two canvases). What leaves: the app in `src/` at the repo root.

Folders carry sequencing, files carry state. Read only the stage you are in.

## Where things live

| Path | Holds |
|---|---|
| `icm/_shared/spec.md` | factory: the product spec. Every stage reads its sections. Never edit casually. |
| `icm/stages/NN_*/CONTEXT.md` | the contract for that phase: inputs, job, output, human check |
| `icm/stages/NN_*/output/` | product: what that phase handed off (the plan, or a handoff note) |
| `src/`, `package.json`, … | the app itself (appears from stage 02 on) |

## The pipeline

| Stage | Job | Output | Human check |
|---|---|---|---|
| `01_engine-plan` | types, PRNG, snapshots, canvas math | `output/phase1-plan.md` | approve the plan + its open decisions |
| `02_sim-core` | pure TS engine, controller, tests | `output/handoff.md` | `npm test` passes; read deviations |
| `03_canvases` | ring + space-time canvases | `output/handoff.md` | see a jam form, click a car, drag-scrub at 60fps |
| `04_controls-a11y` | explainer, controls, readout, keys | `output/handoff.md` | keyboard-only pass, screen reader, Lighthouse |
| `05_mood-ring-ui` | reskin as Figma Variation A | `output/handoff.md` | compare with the Figma frames; interactions intact |

## Route by what just happened

| If | Go to |
|---|---|
| starting the project | `stages/01_engine-plan/CONTEXT.md` |
| stage N output approved by the human | `stages/0{N+1}_*/CONTEXT.md` |
| asked for status | scan `stages/*/output/` — a stage is done when its output file exists |
| asked to change the spec | edit `_shared/spec.md`, then re-check stage 01's plan against it |

## The one rule

Nothing starts the next stage until the human has read and approved the last stage's output. Edits they make to an output file are binding — the next stage reads whatever is there.
