// Sanity suite for plan §8. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { SimulationController } from "./controller.ts";
import { clockOf, detectJams } from "./jams.ts";
import { distAhead, type SimState } from "./nagelSchreckenberg.ts";

const run = (c: SimulationController, ticks: number) => {
  for (let i = 0; i < ticks; i++) c.stepForward();
};
const same = (a: SimState, b: SimState) => {
  assert.equal(a.tick, b.tick);
  assert.deepEqual(a.pos, b.pos);
  assert.deepEqual(a.vel, b.vel);
  assert.deepEqual(a.params, b.params);
};
const stoppedCount = (s: SimState) => s.vel.filter((v) => v === 0).length;

test("1 determinism: same seed → identical state at tick 500", () => {
  const a = new SimulationController({ seed: 42 });
  const b = new SimulationController({ seed: 42 });
  run(a, 500);
  run(b, 500);
  same(a.cur, b.cur);
  const c = new SimulationController({ seed: 43 });
  run(c, 500);
  assert.notDeepEqual(a.cur.pos, c.cur.pos, "a different seed should diverge");
});

test("2 seek(t) equals the straight run for every t, across brake + param events", () => {
  const c = new SimulationController({ seed: 7 });
  const straight: SimState[] = [c.cur];
  const at: Record<number, () => void> = {
    37: () => c.brake(10),
    120: () => c.setSmooth(true),
    200: () => c.setDawdle(0.45),
    300: () => c.setSmooth(false),
  };
  for (let t = 0; t < 400; t++) {
    at[t]?.();
    c.stepForward();
    straight.push(c.cur);
  }
  for (let t = c.minTick; t <= 400; t++) {
    c.seek(t);
    same(c.cur, straight[t]);
  }
  // replayTimeline walks the same states
  const replayed: SimState[] = [];
  c.replayTimeline((s) => replayed.push(s));
  replayed.forEach((s) => same(s, straight[s.tick]));
});

test("3 invariants every tick: count, distinct cells, ring order, speed bounds", () => {
  for (const smooth of [false, true]) {
    for (const density of [0.1, 0.25, 0.5, 0.75]) {
      const c = new SimulationController({ seed: 99, density, smooth });
      const N = c.N;
      for (let t = 0; t < 400; t++) {
        if (t === 150) c.brakeRandomLeader(() => 0.5);
        c.stepForward();
        const { pos, vel, params } = c.cur;
        assert.equal(pos.length, N);
        let total = 0;
        for (let i = 0; i < N; i++) {
          const d = distAhead(pos, i, params.L);
          assert.ok(d >= 1, `collision at tick ${c.cur.tick} (smooth=${smooth}, ρ=${density})`);
          total += d;
          assert.ok(vel[i] <= params.vMax);
        }
        assert.equal(total, params.L, "forward distances must sum to L, or cars changed order");
      }
    }
  }
});

test("4 branching: an edit while scrubbed back discards the old future", () => {
  const a = new SimulationController({ seed: 5 });
  run(a, 50);
  a.brake(3);
  run(a, 200);
  a.brake(8); // at 250, should be discarded
  run(a, 50); // head = 300
  a.seek(200);
  a.brake(5);
  assert.equal(a.head, 200);
  assert.equal(a.eventsAt(250).length, 0);
  run(a, 100);

  const b = new SimulationController({ seed: 5 });
  run(b, 50);
  b.brake(3);
  run(b, 150);
  b.brake(5);
  run(b, 100);
  same(a.cur, b.cur);
});

test("5 jams emerge unprompted: classic, 25%, p = 0.3", () => {
  const c = new SimulationController({ seed: 1, density: 0.25 });
  let first = -1;
  for (let t = 0; t < 150 && first < 0; t++) {
    c.stepForward();
    // after the initial launch from standstill (all cars start at v = 0)
    if (t > 10 && stoppedCount(c.cur) > 0) first = c.cur.tick;
  }
  assert.ok(first > 0, "expected a spontaneous stop within 150 ticks");
});

test("6 punchline: Smooth Drivers dissolve the jams", () => {
  for (const seed of [1, 2, 3]) {
    const c = new SimulationController({ seed, density: 0.25 });
    run(c, 100);
    let classic = 0;
    for (let t = 0; t < 200; t++) {
      c.stepForward();
      classic += stoppedCount(c.cur);
    }
    c.setSmooth(true);
    run(c, 100);
    let smooth = 0;
    for (let t = 0; t < 100; t++) {
      c.stepForward();
      smooth += stoppedCount(c.cur);
    }
    const classicAvg = classic / 200;
    const smoothAvg = smooth / 100;
    console.log(`  seed ${seed}: stopped/tick classic ${classicAvg.toFixed(1)} → smooth ${smoothAvg.toFixed(2)}`);
    assert.ok(classicAvg > 3, "classic mode should be jammed");
    assert.ok(smoothAvg < classicAvg * 0.1, "smooth mode should cut stopped cars by > 90%");
  }
});

test("7b hold: driver stays stopped until release, and a replay reproduces the hold", () => {
  const c = new SimulationController({ seed: 3, density: 0.15, pDawdle: 0 });
  run(c, 50);
  c.hold(0);
  const t0 = c.cur.tick;
  c.stepForward();
  const parked = c.cur.pos[0];
  for (let k = 0; k < 20; k++) {
    c.stepForward();
    assert.equal(c.cur.vel[0], 0, `held driver moved at tick ${c.cur.tick}`);
    assert.equal(c.cur.pos[0], parked);
  }
  c.release(0);
  assert.equal(c.isHeld(0), false);
  run(c, 3);
  assert.ok(c.cur.vel[0] > 0, "released driver should pull away");
  const live = { pos: c.cur.pos.slice(), vel: c.cur.vel.slice(), tick: c.cur.tick };
  c.seek(t0); // replay through the hold from the log alone
  while (c.cur.tick < live.tick) c.stepForward();
  assert.deepEqual(c.cur.pos, live.pos);
  assert.deepEqual(c.cur.vel, live.vel);
});

test("7 brake works: car stops next tick, its follower slows", () => {
  const c = new SimulationController({ seed: 3, density: 0.15, pDawdle: 0 });
  run(c, 50); // deterministic free flow at vMax
  assert.ok(c.cur.vel.every((v) => v === 5));
  const follower = c.N - 1; // car 0's leader is car 1, so car N-1 follows car 0
  c.brake(0);
  c.stepForward();
  assert.equal(c.cur.vel[0], 0);
  run(c, 2);
  assert.ok(c.cur.vel[follower] < 5, "follower should brake within 3 ticks");
});

test("8 jam text: clock positions and a cluster that wraps the ring", () => {
  assert.equal(clockOf(0, 300), 12);
  assert.equal(clockOf(75, 300), 3);
  assert.equal(clockOf(150, 300), 6);
  assert.equal(clockOf(299, 300), 12);

  const params = { L: 300, vMax: 5, pDawdle: 0.3, smooth: false };
  const free: SimState = { tick: 0, pos: Uint16Array.from([0, 50, 100, 150]), vel: Uint8Array.from([5, 5, 5, 5]), params };
  assert.equal(detectJams(free).text, "Free flow, no jams. Average speed 84 mph.");
  assert.deepEqual(detectJams(free).moods, { flying: 4, cruising: 0, slowing: 0, stuck: 0 });

  // cars 0,1 at cells 0,1 and cars 4,5 at 298,299: one stopped run 4→5→0→1 across the wrap
  const wrap: SimState = {
    tick: 0,
    pos: Uint16Array.from([0, 1, 100, 200, 298, 299]),
    vel: Uint8Array.from([0, 0, 5, 5, 0, 0]),
    params,
  };
  const r = detectJams(wrap);
  assert.equal(r.clusters.length, 1);
  assert.equal(r.clusters[0].size, 3, "car 1 is the jam's head (dist 99) so it is leaving, not jammed");
  assert.equal(r.text, "Phantom jam at 12 o'clock. 4 cars stopped. Average speed 28 mph.");
  assert.deepEqual(r.moods, { flying: 2, cruising: 0, slowing: 0, stuck: 4 });
});
