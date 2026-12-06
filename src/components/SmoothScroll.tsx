"use client";

import { useEffect } from "react";

// Eases wheel scrolling toward a target so the page glides and settles with a little weight.
// shortcut: wheel only (keyboard, scrollbar drag and touch stay native); swap for lenis if anchors or nested scrollers need it.
export function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;

    const EASE = 7; // higher = snappier, lower = heavier
    let target = scrollY;
    let raf = 0;
    let last = 0;

    const max = () => document.documentElement.scrollHeight - innerHeight;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const delta = target - scrollY;
      if (Math.abs(delta) < 0.5) {
        scrollTo(0, target);
        raf = 0;
        return;
      }
      scrollTo(0, scrollY + delta * (1 - Math.exp(-EASE * dt)));
      raf = requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1;
      target = Math.min(Math.max(target + e.deltaY * unit, 0), max());
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    // Keyboard, scrollbar drag and anchor jumps move the page natively: follow them.
    const onScroll = () => {
      if (!raf) target = scrollY;
    };

    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
