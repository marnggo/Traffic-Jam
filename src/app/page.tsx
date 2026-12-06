import { Globe } from "lucide-react";
import { Fragment } from "react";
import { HowItsBuilt } from "@/components/HowItsBuilt";
import { SimStage } from "@/components/SimStage";

const GITHUB_URL = "https://github.com/marnggo";
const WEBSITE_URL = ""; // paste the portfolio URL here; while empty the button shows "coming soon"

const KEYS: [string, string][] = [
  ["Space", "play or pause"],
  ["← →", "step one second"],
  ["B", "hold to stop a random driver"],
  ["S", "smooth drivers"],
  ["R", "start over"],
];

const TITLE = "Why traffic jams happen for no reason";

// lucide dropped brand icons, so the GitHub mark is inline
function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="flex-1">
      <SimStage
        hero={
          <header className="flex h-full flex-col justify-center gap-5 bg-pink p-6 py-10 sm:p-14">
            {/* one load moment: the words pull away like cars leaving a jam */}
            <h1 className="max-w-4xl font-display text-5xl leading-[1] tracking-tight sm:text-7xl" aria-label={TITLE}>
              {TITLE.split(" ").map((w, i) => (
                <Fragment key={i}>
                  {i > 0 && " "}
                  <span aria-hidden="true" className="word-in inline-block" style={{ animationDelay: `${i * 70}ms` }}>
                    {w}
                  </span>
                </Fragment>
              ))}
            </h1>
            <p className="max-w-2xl text-lg leading-relaxed sm:text-xl">
              A ring road, a few dozen drivers, four simple rules. No crashes, no merges, no roadworks. The traffic knots up anyway.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
              <p className="font-semibold">Designed and built by Marn</p>
              <div className="flex flex-wrap gap-2.5">
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="pill bg-plum text-sand">
                  <GitHubMark className="size-4" />
                  GitHub
                </a>
                {WEBSITE_URL ? (
                  <a href={WEBSITE_URL} target="_blank" rel="noopener noreferrer" className="pill text-plum ring-2 ring-plum ring-inset hover:bg-plum/10">
                    <Globe className="size-4" aria-hidden />
                    Website
                  </a>
                ) : (
                  <span className="pill text-plum/60 ring-2 ring-plum/30 ring-inset" aria-disabled="true">
                    <Globe className="size-4" aria-hidden />
                    Website coming soon
                  </span>
                )}
              </div>
            </div>
          </header>
        }
        footer={
          <>
            <HowItsBuilt />
            <footer className="on-dark flex flex-col gap-5 bg-plum p-6 text-sand sm:p-10">
              <h2 className="sr-only">Keyboard shortcuts and credits</h2>
              <ul className="flex flex-wrap gap-x-7 gap-y-3" aria-label="Keyboard shortcuts">
                {KEYS.map(([k, what]) => (
                  <li key={k} className="flex items-center gap-2">
                    <kbd>{k}</kbd> {what}
                  </li>
                ))}
              </ul>
              <p className="max-w-3xl text-sm leading-relaxed">
                Designed and built by Marn. The model: Nagel and Schreckenberg&apos;s 1992 traffic automaton, 300 road cells at 7.5 m apiece, one step per simulated
                second. The step-through idea comes from raftviz.
              </p>
            </footer>
          </>
        }
      />
    </main>
  );
}
