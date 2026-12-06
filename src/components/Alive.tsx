"use client";

import { useEffect } from "react";

const BURST_COLORS = ["#ffffff", "#a8dde0", "#ffd20a", "#ff5a4e"]; // the four moods
const BURST_DOTS = 7;

/**
 * Page-wide response to the pointer, no React state:
 * - every [data-look] element leans toward the cursor (CSS reads --lx / --ly, -1..1);
 * - every press drops a small burst of mood-colored "drivers" where it landed.
 * Reduced motion turns both off.
 */
export function Alive() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let px = 0;
    let py = 0;

    const look = () => {
      raf = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-look]")) {
        const r = el.getBoundingClientRect();
        const dx = px - (r.left + r.width / 2);
        const dy = py - (r.top + r.height / 2);
        // full lean once the cursor is ~300px away; closer is proportionally less
        el.style.setProperty("--lx", Math.max(-1, Math.min(1, dx / 300)).toFixed(3));
        el.style.setProperty("--ly", Math.max(-1, Math.min(1, dy / 300)).toFixed(3));
      }
    };
    const onMove = (e: PointerEvent) => {
      if (reduce.matches || e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(look);
    };

    const onDown = (e: PointerEvent) => {
      if (reduce.matches || e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest("input[type='range']")) return; // a drag, not a click
      const burst = document.createElement("div");
      burst.className = "burst";
      burst.setAttribute("aria-hidden", "true");
      burst.style.left = `${e.clientX}px`;
      burst.style.top = `${e.clientY}px`;
      const turn = Math.random() * Math.PI * 2;
      for (let i = 0; i < BURST_DOTS; i++) {
        const a = turn + (i / BURST_DOTS) * Math.PI * 2;
        const d = 26 + Math.random() * 18;
        const dot = document.createElement("span");
        dot.style.setProperty("--dx", `${Math.cos(a) * d}px`);
        dot.style.setProperty("--dy", `${Math.sin(a) * d}px`);
        dot.style.background = BURST_COLORS[i % BURST_COLORS.length];
        burst.append(dot);
      }
      document.body.append(burst);
      setTimeout(() => burst.remove(), 600);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);
  return null;
}
