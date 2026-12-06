// Pure, deterministic Nagel–Schreckenberg ring road. No React, no DOM, no Math.random.
// Plan: icm/stages/01_engine-plan/output/phase1-plan.md §2–3.

export interface SimParams {
  L: number; // ring length in cells
  vMax: number;
  pDawdle: number; // classic-mode dawdle probability
  smooth: boolean; // Smooth Drivers rule set
}

/** Struct-of-arrays. Cars never overtake, so car i's leader is always car (i + 1) % N; id === index. */
export interface SimState {
  tick: number;
  pos: Uint16Array; // cell 0..L-1
  vel: Uint8Array; // 0..vMax
  params: SimParams; // params in force entering this tick
}

/** State at tick T before T's events apply. */
export type SimSnapshot = Readonly<SimState>;

/** Read view for hit-tests and tooltips. Not stored. */
export interface Car {
  id: number;
  pos: number;
  v: number;
}

export interface BrakeEvent {
  tick: number;
  kind: "brake";
  carId: number;
}
export interface ParamEvent {
  tick: number;
  kind: "params";
  patch: Partial<Pick<SimParams, "pDawdle" | "smooth">>;
}
export type SimEvent = BrakeEvent | ParamEvent;

export interface RunConfig {
  seed: number;
  L: number;
  N: number;
  vMax: number;
}

export const P_SMOOTH = 0.02;

export function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Evenly spaced, all stopped: a perfectly uniform start that still jams. */
export function createInitialState(config: RunConfig, pDawdle: number, smooth: boolean): SimState {
  const { L, N, vMax } = config;
  if (!Number.isInteger(N) || N < 0 || N > L) throw new RangeError(`N must be an integer in 0..${L}`);
  const pos = new Uint16Array(N);
  for (let i = 0; i < N; i++) pos[i] = Math.floor((i * L) / N);
  return { tick: 0, pos, vel: new Uint8Array(N), params: { L, vMax, pDawdle, smooth } };
}

/** Distance in cells from car i to its leader (gap + 1). A lone car sees the whole ring. */
export function distAhead(pos: Uint16Array, i: number, L: number): number {
  const N = pos.length;
  if (N === 1) return L;
  return (pos[(i + 1) % N] - pos[i] + L) % L;
}

export function applyParamEvents(params: SimParams, events: readonly SimEvent[] | undefined): SimParams {
  if (!events) return params;
  let out = params;
  for (const e of events) if (e.kind === "params") out = { ...out, ...e.patch };
  return out;
}

/** One tick. Events logged at s.tick apply during the step s.tick → s.tick + 1. */
export function step(s: SimState, events: readonly SimEvent[] | undefined, seed: number): SimState {
  const params = applyParamEvents(s.params, events);
  const { L, vMax, smooth } = params;
  const { pos, vel } = s;
  const N = pos.length;

  // Exactly N draws per tick in index order, so no event or rule shifts another car's dice.
  const rng = mulberry32((seed + s.tick) >>> 0);
  const r = new Float64Array(N);
  for (let i = 0; i < N; i++) r[i] = rng();

  const braked = new Uint8Array(N);
  if (events) for (const e of events) if (e.kind === "brake" && e.carId >= 0 && e.carId < N) braked[e.carId] = 1;

  const dist = new Int32Array(N);
  for (let i = 0; i < N; i++) dist[i] = distAhead(pos, i, L);

  const nv = new Uint8Array(N);
  if (!smooth) {
    // Classic parallel update: the four spec rules.
    for (let i = 0; i < N; i++) {
      let v = Math.min(vel[i] + 1, vMax);
      v = Math.min(v, dist[i] - 1);
      if (r[i] < params.pDawdle) v = Math.max(v - 1, 0);
      if (braked[i]) v = 0;
      nv[i] = v;
    }
  } else if (N > 0) {
    // Leader-first pass so each follower knows its leader's NEW speed (look-ahead / adaptive cruise).
    let start = 0;
    for (let i = 1; i < N; i++) if (dist[i] > dist[start]) start = i;
    for (let k = 0; k < N; k++) {
      const i = (start - k + N) % N;
      const lead = k === 0 ? 0 : nv[(i + 1) % N];
      // dist-1+lead: lands at most one cell behind the leader's new cell (collision-free).
      // 2·dist-1: keep a cushion of about half your speed.
      let v = Math.min(vel[i] + 1, vMax, dist[i] - 1 + lead, 2 * dist[i] - 1);
      if (r[i] < P_SMOOTH) v = Math.max(v - 1, 0);
      if (braked[i]) v = 0;
      nv[i] = v;
    }
  }

  const next = new Uint16Array(N);
  for (let i = 0; i < N; i++) next[i] = (pos[i] + nv[i]) % L;
  return { tick: s.tick + 1, pos: next, vel: nv, params };
}
