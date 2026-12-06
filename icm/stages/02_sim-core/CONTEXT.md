# 02_sim-core — pure deterministic engine plus tests

One job: scaffold the app and ship the React-free simulation core (`src/lib/sim/`) with passing tests.

## Inputs
- Working: ../01_engine-plan/output/phase1-plan.md — sections 1 (tree), 2 (types), 3 (engine), 4 (controller), 7 (jams), 8 (tests).
- Reference: ../../_shared/spec.md §1, §2.1, §2.2.

Do NOT load: plan sections 5–6 (render math); stages 03–04; anything under `src/components/`.

## Process
1. Scaffold Next.js (App Router, TS, Tailwind, `src/`). `create-next-app` refuses a non-empty folder, so scaffold into a temp folder and move its contents to the root. If it writes a `CLAUDE.md`/`AGENTS.md`, add one line pointing to `icm/README.md`.
2. `npm i framer-motion lucide-react clsx tailwind-merge`. Add `allowImportingTsExtensions` and `erasableSyntaxOnly` to tsconfig; add `"test": "node --test src/**/*.test.ts"`.
3. Implement `nagelSchreckenberg.ts`, `jams.ts`, `controller.ts` exactly as the plan says. A change from the plan goes in the handoff, with the reason.
4. Write `sim.test.ts` covering every test in plan §8. Run `npm test` and `npx tsc --noEmit`.

## Outputs
- handoff.md → output/ : files written, test output pasted, deviations from the plan, the controller's public API.

## Human check
Run `npm test`. Read "Deviations". Confirm the Smooth Drivers test numbers look like a punchline (stopped cars go to ~0).
