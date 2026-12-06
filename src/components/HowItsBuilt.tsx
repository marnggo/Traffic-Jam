// Server component: the engineering behind the toy, for people who want to know how it works.

const NOTES: [string, string][] = [
  ["Four rules, one ring", "Nagel and Schreckenberg's 1992 model on 300 road cells: speed up, keep a gap, sometimes hesitate, move. Plain TypeScript, with no React anywhere near the engine."],
  ["Rewind that never drifts", "The hesitation looks random but isn't: every step gets seeded from the run's seed plus the step number. Rewind to any second and the exact same traffic plays out, down to the last driver."],
  ["Snapshots and a brake log", "A snapshot every 5 seconds, plus a log of every brake press and hold. Scrubbing restores the nearest snapshot and replays at most 4 steps, cheap enough to drag through without a stutter."],
  ["Smooth at any frame rate", "The model only steps 12 times a second. Between steps the ring glides every car along, and a single animation loop drives both canvases."],
  ["Works without a mouse", "Every control has a key, screen readers hear the jam report, reduced motion pauses autoplay, and axe finds zero violations."],
  ["Tested where breakage hurts", "Nine tests guard the parts easiest to break quietly: determinism, scrubbing versus a straight run, ring invariants, branching after a rewind, replaying a hold."],
];

const SNIPPET = `seek(t: number) {
  let s = this.snaps.get(Math.floor(t / K) * K)!;
  while (s.tick < t)
    s = step(s, this.events.get(s.tick), this.seed);
  this.cur = s;
}`;

export function HowItsBuilt() {
  return (
    <section aria-labelledby="built-title" className="grid grid-cols-[minmax(0,1fr)] gap-10 bg-sand p-6 py-12 sm:p-14 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-16">
      <div className="flex flex-col gap-6">
        <h2 id="built-title" className="font-display text-4xl leading-tight sm:text-5xl">
          Under the hood
        </h2>
        <p className="max-w-md text-lg leading-relaxed">
          Time travel was the hard part. The whole trick ended up fitting in five lines: jump back to the nearest snapshot, then replay the logged brakes forward.
        </p>
        <pre className="code-card overflow-x-auto rounded-3xl bg-plum p-6 text-[13px] leading-relaxed text-sand">
          <code>{SNIPPET}</code>
        </pre>
      </div>
      <ul className="grid content-start gap-x-10 gap-y-8 sm:grid-cols-2">
        {NOTES.map(([title, body]) => (
          <li key={title} className="flex flex-col gap-2">
            <h3 className="font-display text-xl leading-snug">{title}</h3>
            <p className="leading-relaxed">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
