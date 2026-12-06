# 01_engine-plan — decide the engine before coding

One job: turn the spec into an approved technical plan that stages 02–04 build against without re-deciding anything.

## Inputs
- Reference (every run): ../../_shared/spec.md — all of it.
- Working: the repo root listing (it starts empty apart from `icm/`).

Do NOT load: stages 02–04 contracts; any framework docs beyond what a decision needs.

## Process
1. Inspect the directory; note anything that blocks scaffolding.
2. Write the file tree, the TypeScript types, the per-tick PRNG scheme, the step function, the history/seek/branch rules, the render loop and interpolation math, the hit-test and space-time mapping, the jam detector, and the test list.
3. List every judgment call not settled by the spec under "Open decisions", each with a default.

## Outputs
- phase1-plan.md → output/

## Human check
Read `output/phase1-plan.md`. Approve, or edit it in place — especially the Smooth Drivers rule and the branch-on-edit rule. Stage 02 treats this file as law.
