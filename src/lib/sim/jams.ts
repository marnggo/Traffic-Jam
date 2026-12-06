// Jam detection + the screen-reader sentence. Plan §7.
import { distAhead, type SimState } from "./nagelSchreckenberg.ts";

/** 1 cell = 7.5 m, 1 tick = 1 s → 1 cell/tick = 16.8 mph. */
export const MPH_PER_CELL_TICK = 16.8;

export interface JamCluster {
  size: number;
  stopped: number;
  centerCell: number;
}

export type Mood = "flying" | "cruising" | "slowing" | "stuck";

/** A driver's mood is their speed (Variation A faces). Thresholds assume vMax = 5. */
export const moodOf = (v: number, vMax = 5): Mood => (v === 0 ? "stuck" : v <= 2 ? "slowing" : v < vMax ? "cruising" : "flying");

export interface JamReport {
  clusters: JamCluster[]; // worst first: most stopped, then largest
  stopped: number; // all cars with v = 0
  avgMph: number;
  moods: Record<Mood, number>;
  text: string;
}

/** Cell 0 is 12 o'clock; cars drive clockwise. */
export function clockOf(cell: number, L: number): number {
  return ((Math.round((cell / L) * 12) + 11) % 12) + 1;
}

export function detectJams(s: SimState): JamReport {
  const { pos, vel } = s;
  const { L } = s.params;
  const N = pos.length;
  const jam = new Uint8Array(N);
  let stopped = 0;
  let vSum = 0;
  const moods: Record<Mood, number> = { flying: 0, cruising: 0, slowing: 0, stuck: 0 };
  for (let i = 0; i < N; i++) {
    jam[i] = vel[i] <= 1 && distAhead(pos, i, L) <= 2 ? 1 : 0;
    if (vel[i] === 0) stopped++;
    vSum += vel[i];
    moods[moodOf(vel[i], s.params.vMax)]++;
  }

  const clusters: JamCluster[] = [];
  const push = (first: number, size: number) => {
    if (size < 3) return;
    let st = 0;
    for (let k = 0; k < size; k++) if (vel[(first + k) % N] === 0) st++;
    if (st === 0) return; // a slow, rolling platoon is not a jam ("2 jams · 0 cars stopped" reads wrong)
    clusters.push({ size, stopped: st, centerCell: pos[(first + Math.floor(size / 2)) % N] });
  };

  // Start the walk just after a non-jam car so a run that wraps past car N-1 → 0 stays whole.
  const breakAt = jam.indexOf(0);
  if (N > 0 && breakAt === -1) push(0, N);
  else if (N > 0) {
    let first = -1;
    for (let k = 1; k <= N; k++) {
      const i = (breakAt + k) % N;
      if (jam[i]) {
        if (first === -1) first = i;
      } else if (first !== -1) {
        push(first, (i - first + N) % N);
        first = -1;
      }
    }
  }
  clusters.sort((a, b) => b.stopped - a.stopped || b.size - a.size);

  const avgMph = N ? Math.round((vSum / N) * MPH_PER_CELL_TICK) : 0;
  const report: JamReport = { clusters, stopped, avgMph, moods, text: "" };
  report.text = describeJams(report, L);
  return report;
}

export function describeJams(r: Omit<JamReport, "text" | "moods">, L: number): string {
  const speed = `Average speed ${r.avgMph} mph.`;
  const n = r.clusters.length;
  if (n === 0) return `Free flow, no jams. ${speed}`;
  const where = `${clockOf(r.clusters[0].centerCell, L)} o'clock`;
  const cars = `${r.stopped} ${r.stopped === 1 ? "car" : "cars"} stopped.`;
  return n === 1 ? `Phantom jam at ${where}. ${cars} ${speed}` : `${n} phantom jams, the worst at ${where}. ${cars} ${speed}`;
}
