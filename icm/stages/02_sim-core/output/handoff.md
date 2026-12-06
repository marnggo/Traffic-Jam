# Stage 02 handoff — sim core

Status: DONE, awaiting human check. 2026-11-29.

## Files written

| File | What |
|---|---|
| `src/lib/sim/nagelSchreckenberg.ts` | types, `mulberry32`, `createInitialState`, `distAhead`, `applyParamEvents`, `step` (pure) |
| `src/lib/sim/jams.ts` | `detectJams`, `describeJams`, `clockOf`, `MPH_PER_CELL_TICK` (pure) |
| `src/lib/sim/controller.ts` | `SimulationController`, constants `K`, `WINDOW`, `JAM_EVERY`, `DENSITY_MIN/MAX` |
| `src/lib/sim/sim.test.ts` | the 8 tests from plan §8 |

Scaffold: Next 16.4.6, React 19.3, Tailwind 4.3, TS 5.9, created by `create-next-app` in a temp folder and moved to the repo root. Added `framer-motion`, `lucide-react`, `clsx`, `tailwind-merge`. tsconfig gained `allowImportingTsExtensions` and `erasableSyntaxOnly`. package.json gained `"type": "module"` and `"test"`.

## Checks

```
npm test        → 8/8 pass (≈170 ms)
  seed 1: stopped/tick classic 24.7 → smooth 0.50
  seed 2: stopped/tick classic 23.8 → smooth 0.44
  seed 3: stopped/tick classic 24.9 → smooth 0.24
npx tsc --noEmit → clean (after `npx next typegen`; see note)
npx eslint src/lib → clean
npm run build    → static build OK
```

How fast Smooth Drivers dissolve a jam (seed 1, 25%, toggled at tick 300):

| ticks after toggle | 0 | 1 | 3 | 5 | 10 | 20 | 30 |
|---|---|---|---|---|---|---|---|
| stopped cars | 25 | 1 | 4 | 0 | 6 | 2 | 0 |
| cars at v ≤ 2 | 54 | 48 | 35 | 27 | 27 | 22 | 19 |
| avg mph | 28 | 37 | 47 | 52 | 53 | 59 | 65 |

Stopped cars vanish almost at once, because whole queues now start together. Speed recovers over about 30 ticks (≈2.5 s at 12 Hz), so on screen the crimson fades through amber to green instead of popping. Under smooth rules, 50% density settles at about 32 mph and 75% at about 21 mph with a few stops. Very dense traffic still crawls, which is the honest result.

## Controller API (what stage 03/04 use)

```ts
const c = new SimulationController({ seed?, density? = 0.25, L? = 300, vMax? = 5, pDawdle? = 0.3, smooth? = false, tickHz? = 12 });

// fields read in the rAF loop (no React)
c.cur, c.prev            // SimState at tick and tick-1; lerp between them
c.head, c.minTick, c.N, c.L, c.vMax, c.playing, c.tickHz, c.jams

// time
c.stepForward()           // the loop calls this per tick while playing
c.seek(t)                 // clamps to [minTick, head]; does NOT change playing
c.stepBack()
c.play() / c.pause() / c.toggle() / c.setTickHz(hz)   // 1..60

// interventions (branch the timeline when cur.tick < head)
c.brake(carId)            // v = 0 in step cur.tick → cur.tick+1
c.brakeRandomLeader(rand?) → carId | -1     // the B key
c.setSmooth(bool) / c.setDawdle(p)
c.setDensity(d)           // new run, same seed, clamped to 0.10..0.75
c.reset(seed?)            // new run, new random seed by default; keeps density/dawdle/smooth

// reads
c.effectiveParams()       // includes edits pending at cur.tick (use for UI switches)
c.eventsAt(tick), c.getCar(id)

// React: useSyncExternalStore(c.subscribe, c.getUiState)   (both pre-bound)
// UiState = { tick, head, minTick, playing, tickHz, N, density, seed, params, jams }
// emitted per tick and per command, never per frame

// space-time diagram
c.setTimelineListener({ row(s), truncate(afterTick /* -1 = new run */) })
c.replayTimeline(fn)      // recompute every tick in [minTick, head]; call after attaching to paint existing rows
```

## Deviations from the plan

1. **`minTick` rounds up, not down**: `ceil((head − 600 + 1)/K)·K`. Rounding down let the window reach 604 rows, which overflows the 600-row ring buffer.
2. **`createInitialState(config, pDawdle, smooth)`** takes the two mutable params next to `RunConfig`, which still matches the plan's type.
3. **API extras not named in plan §4**: `brakeRandomLeader`, `replayTimeline`, `setTimelineListener`, `eventsAt`, `getCar`, `effectiveParams`. Stages 03/04 need them.
4. **`seek` leaves play state alone.** Whether dragging the diagram pauses is a stage 03 UI choice.
5. **`"type": "module"` in package.json** removes Node's reparse warning when running the tests. The build is unaffected.

## Notes

- `create-next-app` ran `git init` with one commit holding only the scaffold. `icm/` and all stage 02 files are uncommitted.
- Next 16 wrote `AGENTS.md`, and `next dev` rewrites its marked block. A pointer to `icm/README.md` is appended outside that block.
- On a fresh clone, `tsc --noEmit` fails on `LayoutProps` until `next dev`, `next build` or `next typegen` generates the route types. That is scaffold behavior, not ours.

## Human check

Run `npm test`. Read the deviations. Judge the dissolve table: is "stops vanish at once, speed recovers in ~2.5 s" the punchline you want? If you'd rather see a slower melt, the lever is the smooth rule in `step` (for example, drop the look-ahead to `lead >> 1`). That is a one-line change and test 6 re-checks it.
