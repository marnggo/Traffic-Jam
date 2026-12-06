import type { Mood } from "@/lib/sim/jams";

// Figma "Face" component: a U-smile whose eyes say how fast the driver is going. Colored via currentColor.
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }).join(" ");
const STAR_L = star(15, 14, 6.5);
const STAR_R = star(33, 14, 6.5);

/** look: lean toward the cursor (see Alive.tsx and .look in globals.css). */
export function Face({ mood, className, look }: { mood: Mood; className?: string; look?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className={look ? `look ${className ?? ""}` : className} data-look={look || undefined} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {mood === "flying" && (
        <g fill="currentColor" stroke="none">
          <polygon points={STAR_L} />
          <polygon points={STAR_R} />
        </g>
      )}
      {mood === "cruising" && (
        <g fill="currentColor" stroke="none">
          <circle cx="15" cy="14" r="4.5" />
          <circle cx="33" cy="14" r="4.5" />
        </g>
      )}
      {mood === "slowing" && (
        <>
          <circle cx="15" cy="14" r="4.5" fill="currentColor" stroke="none" />
          <path d="M28 14h10" strokeWidth="4.5" />
        </>
      )}
      {mood === "stuck" && (
        <>
          <path d="M10 9l7 5-7 5" strokeWidth="4" />
          <path d="M38 9l-7 5 7 5" strokeWidth="4" />
        </>
      )}
      {mood === "stuck" ? <path d="M14 34h20" strokeWidth="8" /> : <path d="M11 26c0 15 26 15 26 0" strokeWidth="8" />}
    </svg>
  );
}

/** Dot / face color per mood, as Tailwind text colors. */
export const MOOD_TEXT: Record<Mood, string> = { flying: "text-white", cruising: "text-sky", slowing: "text-sun", stuck: "text-tomato" };
