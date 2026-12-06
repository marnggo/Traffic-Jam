# Phase 1 plan — engine, history, canvas math

Status: AWAITING APPROVAL. Directory inspected 2026-11-29: empty apart from `icm/`. Node 26.13, npm 11.20.

Calibration used throughout: 1 cell = 7.5 m, 1 tick = 1 s of simulated time, so 1 cell/tick = 16.8 mph and `vMax = 5` = 84 mph. Playback at 12 Hz is 12× real time.

Defaults: `L = 300`, `vMax = 5`, `pDawdle = 0.3`, density 25% (N = 75), tick rate 12 Hz, `K = 5`, history window 600 ticks.

## 1. File tree

```
src/
  app/
    layout.tsx  page.tsx  globals.css
  lib/
    cn.ts                       clsx + tailwind-merge, one line
    sim/
      nagelSchreckenberg.ts     types, mulberry32, createInitialState, step   (pure)
      jams.ts                   detectJams, describeJams                       (pure)
      controller.ts             SimulationController: history, events, seek, play state
      sim.test.ts               node:test sanity suite
    render/
      canvas.ts                 fitCanvasToDpr, speed-ramp LUT
      ringRenderer.ts           drawRing, hitTestRing                          (plain functions)
      spaceTimeRenderer.ts      paintRow, drawSpaceTime, yToTick
  components/
    SimStage.tsx                owns controller + the single rAF loop
    RingCanvas.tsx              pointer events → hover / brake
    SpaceTimeCanvas.tsx         pointer events → seek (drag with pointer capture)
    Controls.tsx  JamReadout.tsx  Explainer.tsx
    useKeyboardShortcuts.ts
```

Tests run on Node's built-in runner with native TS type-stripping (`node --test`), so no Vitest/Jest. That needs `allowImportingTsExtensions` + `erasableSyntaxOnly` in tsconfig (no enums, no parameter properties).

## 2. Types

```ts
export interface SimParams {
  L: number;            // ring length in cells
  vMax: number;
  pDawdle: number;      // classic-mode dawdle probability
  smooth: boolean;      // Smooth Drivers rule set
}

/** Struct-of-arrays. Cars never overtake on a NaSch ring, so ring order is fixed:
 *  car i's leader is always car (i + 1) % N. Car id === array index. */
export interface SimState {
  tick: number;
  pos: Uint16Array;     // cell index 0..L-1
  vel: Uint8Array;      // 0..vMax
  params: SimParams;    // params in force entering this tick
}

/** State at tick T *before* T's events apply. Restoring it and stepping with T's events reproduces T+1. */
export type SimSnapshot = Readonly<SimState>;

/** Read view for hit-tests, tooltips, the B key. Not stored. */
export interface Car { id: number; pos: number; v: number }

export interface BrakeEvent { tick: number; kind: "brake"; carId: number }
export interface ParamEvent { tick: number; kind: "params"; patch: Partial<Pick<SimParams, "pDawdle" | "smooth">> }
export type SimEvent = BrakeEvent | ParamEvent;

export interface RunConfig { seed: number; L: number; N: number; vMax: number }
```

Why `ParamEvent`: toggling Smooth Drivers or moving the dawdle slider mid-run changes the future. If it were not logged, scrubbing back across the toggle would replay the wrong rules. Density changes N, so it starts a new run instead (see §4).

## 3. Engine

### PRNG

```ts
export function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// per tick, as specced: rng = mulberry32((baseSeed + tick) >>> 0)
```

Mulberry32's first step adds the golden-ratio constant and then avalanches, so consecutive seeds give uncorrelated streams. The determinism rule that matters: **exactly N draws per tick, in car-index order, whether or not a car dawdles**. Then no event or rule can shift another car's random number.

### Initial state

Cars evenly spaced (`pos_i = floor(i·L/N)`), `v = 0`. A perfectly uniform start that still jams is the strongest "for no reason".

### `step(s, events, seed): SimState` — pure, returns a new state

```
params  = s.params with every ParamEvent at s.tick applied
r[i]    = rng() for i in 0..N-1                       // always N draws
braked  = carIds of BrakeEvents at s.tick
dist(i) = (pos[(i+1)%N] - pos[i] + L) % L, or L when N == 1

classic (parallel update, the 4 spec rules):
  for each i:
    v = min(vel[i] + 1, vMax)                         // 1 accelerate
    v = min(v, dist(i) - 1)                           // 2 safe gap
    if r[i] < pDawdle: v = max(v - 1, 0)              // 3 dawdle
    if i in braked: v = 0                             // user tap
    nv[i] = v

smooth (leader-first pass, so each follower knows its leader's NEW speed):
  start = index of the largest dist(i) (lowest index on ties)
  for k in 0..N-1, i = (start - k + N) % N:
    lead = k == 0 ? 0 : nv[(i+1)%N]
    v = min(vel[i] + 1, vMax, dist(i) - 1 + lead, 2·dist(i) - 1)
    if r[i] < P_SMOOTH (0.02): v = max(v - 1, 0)
    if i in braked: v = 0
    nv[i] = v

nextPos[i] = (pos[i] + nv[i]) % L
return { tick: s.tick + 1, pos: nextPos, vel: nv, params }
```

No collisions in either mode:
- Classic: a car moves at most `dist − 1` while its leader never moves backward.
- Smooth: a car moves at most `dist − 1 + lead`, which lands it at most one cell behind its leader's new cell. The first car in the pass uses `lead = 0`, the safe case. Braking only lowers a speed, so it never breaks either proof.

What the smooth rule means in the explainer:
- `dist − 1 + lead`: look ahead at what the car in front is actually doing. A stopped queue starts moving together instead of one car at a time, so the jam drains.
- `2·dist − 1`: keep a cushion of about half your speed in cells, so 75% density doesn't turn into an 84 mph bumper-to-bumper train.
- `P_SMOOTH = 0.02`: hardly any random dawdling.

## 4. `SimulationController` (React-free)

State it holds:

```
config: RunConfig
snaps:  Map<tick, SimSnapshot>      // ticks that are multiples of K, inside the window
events: Map<tick, SimEvent[]>
head:   number                      // latest tick ever computed on this timeline
cur:    SimState                    // the displayed tick (cur.tick ≤ head)
prev:   SimState                    // cur.tick − 1, for interpolation (=== cur right after a seek)
playing, tickHz
minTick = max(0, head − 600) rounded down to a multiple of K
```

Operations:

| Method | Behavior |
|---|---|
| `stepForward()` | `prev = cur; cur = step(cur, events.get(cur.tick), seed)`. If `cur.tick > head`: `head = cur.tick`, store a snapshot when `tick % K == 0`, emit the new row to the diagram, prune snapshots and events below `minTick`. Replaying a tick below `head` recomputes it, which is cheap and gives the same result. |
| `seek(t)` | clamp to `[minTick, head]`; start from the snapshot at `floor(t/K)·K`; `step` forward up to K−1 times with logged events; set `prev` to the second-to-last state. |
| `stepBack()` | `seek(cur.tick − 1)` |
| `brake(carId)` / `setSmooth(b)` / `setDawdle(p)` | **Branch rule:** if `cur.tick < head`, drop every event and snapshot with tick > `cur.tick`, set `head = cur.tick`, clear diagram rows after it. Then log the event at `cur.tick`, deduping identical events. It takes effect in the step `cur.tick → cur.tick + 1`. |
| `setDensity(d)` / `reset()` | new run: N = round(d·L), same seed (R picks a new seed), history cleared |
| `setTickHz(hz)`, `play()`, `pause()`, `toggle()` | play state only |
| `subscribe(fn)` / `getUiState()` | low-rate UI state for `useSyncExternalStore`: tick, head, minTick, playing, params, jam report. Emitted per tick and per command, never per frame. Returns the same object until something changes. |

Memory: 120 snapshots × 225 cars × 3 bytes ≈ 80 KB. Storing every tick would only be about 400 KB and would remove the fast-forward. I kept K = 5 because the spec asks for it and it exercises the replay path that the tests prove. See Open decision D3.

## 5. Render loop and sub-tick interpolation

There is one `requestAnimationFrame` loop, in `SimStage`. React never re-renders per frame.

```
frame(now):
  dt = min(now - last, 250); last = now               // tab-switch guard
  tickMs = 1000 / tickHz
  if playing:
    acc += dt; n = 0
    while acc >= tickMs and n < 4: ctrl.stepForward(); acc -= tickMs; n++
    if n == 4: acc = 0                                // drop backlog, never spiral
    alpha = acc / tickMs                              // 0..1
  else alpha = 1                                      // paused: show the exact tick
  drawRing(ctx, ctrl.prev, ctrl.cur, alpha, hover)
  drawSpaceTime(ctx2, ctrl.cur.tick, ctrl.minTick, ctrl.head)
```

Position on the ring, with wrap:

```
d       = (cur.pos[i] - prev.pos[i] + L) % L          // always forward, ≤ vMax < L
x       = prev.pos[i] + d · alpha                     // fractional cell, may exceed L; angle math wraps
θ       = −π/2 + 2π · x / L                           // 12 o'clock = cell 0, clockwise
vDraw   = lerp(prev.vel[i], cur.vel[i], alpha)        // for color
braking = cur.vel[i] < prev.vel[i]
```

Interpolation is **linear on purpose**. In NaSch a car travels exactly `v` cells during a tick, so constant speed inside the tick is the true motion. Easing would make every car pulse at 12 Hz.

Reduced motion (`prefers-reduced-motion`): the sim loads paused (WCAG 2.2.2), the brake ripple and flare pulse are turned off, and the glide is kept, because the motion is the content.

## 6. Canvas math

**DPR fit.** A `ResizeObserver` on each wrapper (using `devicePixelContentBoxSize` when present) sets `canvas.width = round(cssW·dpr)`, then `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`. Drawing code works in CSS px. Wrappers have a fixed aspect ratio, so there is no layout shift.

**Ring.**
- Center `(cx, cy)`, lane radius `R = S/2 − 24`, cell arc `a = 2πR/L` (≈ 5 px at S = 560).
- Each car is a rounded rect `0.8a × 3 px`, rotated to `θ + π/2`.
- Color comes from a 64-entry LUT indexed by `vDraw/vMax`: crimson → amber → emerald/cyan. Lightness also rises with speed, so the ramp still reads in grayscale (WCAG 1.4.1).
- Brake flare: a pre-rendered glow sprite drawn behind braking cars. No `shadowBlur` per car.
- Cost is about 225 transforms per frame, well under 2 ms.

**Ring hit-test** (pointer in CSS px):

```
dx = px − cx; dy = py − cy
if |hypot(dx, dy) − R| > 14: none
x = ((atan2(dy, dx) + π/2) mod 2π) / 2π · L          // pointer as fractional cell
car = argmin over i of circular |drawX[i] − x|        // drawX cached by the last drawRing
hit if that distance ≤ max(1.5, 10 / a) cells
```

N ≤ 225, so a linear scan is fine. Hover draws a target ring and a tooltip "Car #id · 42 mph · Click to tap brakes".

**Space-time diagram.**
- An offscreen canvas `L × 600`, used as a ring buffer: tick t lives on row `t % 600`.
- When a new head tick is computed, `paintRow` fills one reusable 1-row `ImageData` (Uint32 view): background, plus one pixel per car colored by speed. Stopped cars are dark crimson on a light paper ground. It is written with `putImageData(row, 0, t % 600)`.
- Each frame, the window `[minTick, head]` is drawn unwrapped (two `drawImage` slices, `imageSmoothingEnabled = false`). Time runs downward and the oldest tick is at the top. Cars move right, so jams show as stripes sloping down-left.
- `y(t) = (t − minTick) / 600 · h`, and its inverse `yToTick(y) = clamp(minTick + floor(y / h · 600), minTick, head)`.
- Pointer down and pointer move (with pointer capture) call `ctrl.seek(yToTick(y))`.
- A crosshair marks the row of `cur.tick` with a `t = 1234` label. Rows after `cur.tick` (the known future) get a 50% paper veil.
- On a branch, rows `(cur.tick, head]` are cleared.

## 7. Jam detector (`jams.ts`, run every 15 ticks on `cur`)

```
jam car  = vel ≤ 1 and dist ≤ 2
cluster  = maximal run of ≥ 3 consecutive jam cars in ring order (runs may wrap past car N−1 → 0)
report   = { clusters: [{ size, stopped, centerCell }], stopped: count(v == 0), avgMph: mean(v) · 16.8 }
clock(c) = ((round(c / L · 12) + 11) % 12) + 1        // cell 0 → 12 o'clock, clockwise
text     = clusters ? "Phantom jam active at 3 o'clock · 16 cars stopped · Avg speed 14 mph"
                    : "Free flow · 0 jams · Avg speed 71 mph"
           (several jams: "2 phantom jams · largest at 3 o'clock · …")
```

The visible readout shows `text`. The `aria-live="polite"` region only speaks when the jam count or the largest jam's clock position changes, so a screen reader isn't flooded every 1.25 s.

## 8. Tests (`sim.test.ts`, `node --test`)

1. **Determinism.** Two runs with the same seed give byte-equal `pos`/`vel` at tick 500.
2. **Seek equals straight run.** Run 400 ticks with a brake at 37, smooth on at 120, a dawdle change at 200, then smooth off at 300. For every t in [minTick, 400], `seek(t)` matches the state recorded on the straight run.
3. **Invariants, every tick, both modes, densities 10/25/50/75%.** Car count is constant, positions are distinct, ring order is preserved, `0 ≤ v ≤ vMax`.
4. **Branching.** Seek back 100 ticks and brake: `head` becomes cur, later events are gone, and a replay matches a fresh run with the same event log.
5. **Jams emerge.** Classic, 25%, p = 0.3: some car has v = 0 within 150 ticks of a uniform start.
6. **Punchline.** At 25% after 300 classic ticks, turn smooth on: the average stopped count over ticks +100..+200 is below 10% of the classic average.
7. **Brake works.** In free flow at 15%, brake one car: its v is 0 on the next tick, and its follower's v falls within 3 ticks.
8. **Jam text.** Hand-built states give "12 o'clock" for cell 0, "3 o'clock" for cell 75, and handle a cluster that wraps the ring.

## 9. Keyboard and a11y (stage 04 builds it, decided now)

- One `keydown` listener on `window`.
- Letters are ignored while typing in a text field.
- `←`/`→` and `Space` defer to native controls when a range slider or button has focus, so nothing double-fires.
- `Space` play/pause · `←`/`→` step back/forward when paused (while playing they pause and step) · `B` brake a random car among those at the current max speed (the log records the carId, so the pick need not be seeded) · `S` Smooth Drivers · `R` reset with a new seed.
- The ring canvas has `role="img"` and an `aria-label` from the jam text. Clicking cars is a mouse bonus; `B` is the keyboard path to the same action. The diagram's keyboard twin is the native `<input type="range">` timeline scrubber.
- Visible focus rings; every control has a label; `tabular-nums` on all numbers.

## Open decisions (defaults apply unless you edit them)

- **D1 Smooth rule.** The §3 rule: anticipation + half-speed cushion + p = 0.02. Its constants are tuned until test 6 passes. Alternative: lower p only. That is weaker, because above about 15% density jams persist even at p = 0.
- **D2 Branch on edit.** An intervention while scrubbed back discards the future, like editing a video timeline. Alternative: refuse edits unless at head.
- **D3 History.** K = 5 snapshots plus fast-forward, as specced. Alternative: store every tick (about 400 KB) and drop the fast-forward.
- **D4 Brake = 1-tick stop.** The car's v is forced to 0 for one tick. In free flow at 84 mph that is already a hard shock. Alternative: hold for 3 ticks for a bigger jam.
- **D5 Density changes reset the run.** A new N invalidates history. Alternative: add or remove cars live and log it as an event (more code, small gain).
