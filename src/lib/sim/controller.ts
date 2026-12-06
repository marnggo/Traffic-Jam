// Time-travel controller around the pure engine. React-free. Plan §4.
import { detectJams, type JamReport } from "./jams.ts";
import {
  applyParamEvents,
  createInitialState,
  step,
  type Car,
  type SimEvent,
  type SimParams,
  type SimSnapshot,
  type SimState,
} from "./nagelSchreckenberg.ts";

export const K = 5; // snapshot every K ticks
export const WINDOW = 600; // ticks of history (= space-time diagram rows)
export const JAM_EVERY = 15; // ticks between jam reports
export const DENSITY_MIN = 0.1;
export const DENSITY_MAX = 0.75;

export interface UiState {
  tick: number;
  head: number;
  minTick: number;
  playing: boolean;
  tickHz: number;
  N: number;
  density: number;
  seed: number;
  params: SimParams; // effective at the current tick, pending edits included
  jams: JamReport;
}

/** The space-time diagram listens here: one call per newly computed head tick. */
export interface TimelineListener {
  row(s: SimState): void;
  /** Rows after `afterTick` are gone (-1 = everything, i.e. a new run). */
  truncate(afterTick: number): void;
}

export interface ControllerOptions {
  seed?: number;
  density?: number;
  L?: number;
  vMax?: number;
  pDawdle?: number;
  smooth?: boolean;
  tickHz?: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const randomSeed = () => (Math.random() * 2 ** 32) >>> 0;

export class SimulationController {
  seed = 0;
  N = 0;
  L: number;
  vMax: number;
  head = 0;
  minTick = 0;
  cur!: SimState;
  prev!: SimState; // cur.tick - 1 for interpolation; === cur right after a run starts
  playing = false;
  tickHz: number;
  jams!: JamReport;

  private snaps = new Map<number, SimSnapshot>();
  /** Drivers whose brake pedal is being held; each step logs a brake for them, so replays reproduce the hold. */
  private held = new Set<number>();
  private events = new Map<number, SimEvent[]>();
  private listeners = new Set<() => void>();
  private timeline: TimelineListener | null = null;
  private ui!: UiState;

  constructor(opts: ControllerOptions = {}) {
    this.L = opts.L ?? 300;
    this.vMax = opts.vMax ?? 5;
    this.tickHz = opts.tickHz ?? 12;
    this.newRun(opts.seed ?? randomSeed(), opts.density ?? 0.25, opts.pDawdle ?? 0.3, opts.smooth ?? false);
  }

  // ── run lifecycle ─────────────────────────────────────────────

  private newRun(seed: number, density: number, pDawdle: number, smooth: boolean) {
    this.seed = seed >>> 0;
    this.N = Math.round(clamp(density, DENSITY_MIN, DENSITY_MAX) * this.L);
    this.cur = this.prev = createInitialState({ seed: this.seed, L: this.L, N: this.N, vMax: this.vMax }, pDawdle, smooth);
    this.head = this.minTick = 0;
    this.snaps = new Map([[0, this.cur]]);
    this.events = new Map();
    this.held.clear();
    this.jams = detectJams(this.cur);
    this.timeline?.truncate(-1);
    this.timeline?.row(this.cur);
    this.emit();
  }

  /** New run with a new seed (or the given one); keeps density, dawdle and Smooth Drivers. */
  reset(seed: number = randomSeed()) {
    const p = this.effectiveParams();
    this.newRun(seed, this.N / this.L, p.pDawdle, p.smooth);
  }

  /** A new N invalidates history, so density starts a new run with the same seed. */
  setDensity(d: number) {
    const p = this.effectiveParams();
    this.newRun(this.seed, d, p.pDawdle, p.smooth);
  }

  // ── time ──────────────────────────────────────────────────────

  stepForward() {
    for (const id of this.held) this.brake(id);
    const next = step(this.cur, this.events.get(this.cur.tick), this.seed);
    this.prev = this.cur;
    this.cur = next;
    if (next.tick > this.head) {
      this.head = next.tick;
      if (next.tick % K === 0) this.snaps.set(next.tick, next);
      this.prune();
      this.timeline?.row(next);
    }
    // every step for the first JAM_EVERY ticks, or a fresh run reads "75 stuck" beside "Free flow" for a second
    if (next.tick % JAM_EVERY === 0 || next.tick < JAM_EVERY) this.jams = detectJams(next);
    this.emit();
  }

  /** Restore the nearest snapshot and fast-forward (≤ K-1 steps) with the logged events. */
  seek(t: number) {
    t = clamp(Math.round(t), this.minTick, this.head);
    let s: SimState = this.snaps.get(Math.floor(t / K) * K)!;
    let p = s;
    while (s.tick < t) {
      p = s;
      s = step(s, this.events.get(s.tick), this.seed);
    }
    this.prev = p;
    this.cur = s;
    this.jams = detectJams(s);
    this.emit();
  }

  stepBack() {
    this.seek(this.cur.tick - 1);
  }

  /** Recompute every tick in [minTick, head] in order; used to (re)paint the space-time diagram. */
  replayTimeline(fn: (s: SimState) => void) {
    let s: SimState = this.snaps.get(this.minTick)!;
    fn(s);
    while (s.tick < this.head) {
      s = step(s, this.events.get(s.tick), this.seed);
      fn(s);
    }
  }

  private prune() {
    // Round up so [minTick, head] never exceeds WINDOW rows.
    const m = Math.max(0, Math.ceil((this.head - WINDOW + 1) / K) * K);
    if (m <= this.minTick) return;
    this.minTick = m;
    for (const t of this.snaps.keys()) if (t < m) this.snaps.delete(t);
    for (const t of this.events.keys()) if (t < m) this.events.delete(t);
  }

  // ── interventions (branch the timeline when scrubbed back) ────

  private addEvent(e: SimEvent) {
    const T = this.cur.tick;
    if (T < this.head) {
      for (const t of this.snaps.keys()) if (t > T) this.snaps.delete(t);
      for (const t of this.events.keys()) if (t > T) this.events.delete(t);
      this.head = T;
      this.timeline?.truncate(T);
    }
    const list = this.events.get(T) ?? [];
    if (e.kind === "brake") {
      if (!list.some((x) => x.kind === "brake" && x.carId === e.carId)) list.push(e);
    } else {
      const existing = list.find((x) => x.kind === "params");
      if (existing && existing.kind === "params") existing.patch = { ...existing.patch, ...e.patch };
      else list.push(e);
    }
    this.events.set(T, list);
    this.emit();
  }

  /** Forces the car to v = 0 in the step cur.tick → cur.tick + 1. */
  brake(carId: number) {
    if (!Number.isInteger(carId) || carId < 0 || carId >= this.N) return;
    this.addEvent({ tick: this.cur.tick, kind: "brake", carId });
  }

  /** Press and hold: the driver stays stopped every step until release(). */
  hold(carId: number) {
    if (!Number.isInteger(carId) || carId < 0 || carId >= this.N) return;
    this.held.add(carId);
    this.brake(carId);
  }

  release(carId: number) {
    if (this.held.delete(carId)) this.emit();
  }

  isHeld(carId: number): boolean {
    return this.held.has(carId);
  }

  /** Any held driver (pointer, B key or the explainer demo), or -1. */
  firstHeld(): number {
    for (const id of this.held) return id;
    return -1;
  }

  /** Brakes a random car among those at the current top speed. Returns its id, or -1. */
  brakeRandomLeader(rand: () => number = Math.random): number {
    const { vel } = this.cur;
    let top = 0;
    for (const v of vel) top = Math.max(top, v);
    const ids: number[] = [];
    vel.forEach((v, i) => v === top && ids.push(i));
    if (!ids.length) return -1;
    const id = ids[Math.floor(rand() * ids.length)];
    this.brake(id);
    return id;
  }

  setSmooth(smooth: boolean) {
    this.addEvent({ tick: this.cur.tick, kind: "params", patch: { smooth } });
  }

  setDawdle(p: number) {
    this.addEvent({ tick: this.cur.tick, kind: "params", patch: { pDawdle: clamp(p, 0, 1) } });
  }

  // ── play state ────────────────────────────────────────────────

  play() {
    this.playing = true;
    this.emit();
  }
  pause() {
    this.playing = false;
    this.emit();
  }
  toggle() {
    this.playing = !this.playing;
    this.emit();
  }
  setTickHz(hz: number) {
    this.tickHz = clamp(hz, 1, 60);
    this.emit();
  }

  // ── reads ─────────────────────────────────────────────────────

  effectiveParams(): SimParams {
    return applyParamEvents(this.cur.params, this.events.get(this.cur.tick));
  }

  eventsAt(tick: number): readonly SimEvent[] {
    return this.events.get(tick) ?? [];
  }

  getCar(id: number): Car | null {
    if (id < 0 || id >= this.N) return null;
    return { id, pos: this.cur.pos[id], v: this.cur.vel[id] };
  }

  setTimelineListener(l: TimelineListener | null) {
    this.timeline = l;
  }

  // useSyncExternalStore pair: bound so they can be passed directly.
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getUiState = (): UiState => this.ui;

  private emit() {
    this.ui = {
      tick: this.cur.tick,
      head: this.head,
      minTick: this.minTick,
      playing: this.playing,
      tickHz: this.tickHz,
      N: this.N,
      density: this.N / this.L,
      seed: this.seed,
      params: this.effectiveParams(),
      jams: this.jams,
    };
    for (const fn of this.listeners) fn();
  }
}
