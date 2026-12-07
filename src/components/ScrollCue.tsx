"use client";

import { ArrowDown } from "lucide-react";
import { useEffect, useState } from "react";

// Testers didn't realise the page scrolls. Shows until the first scroll, then never again this visit.
export function ScrollCue() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // arrives once the headline has settled, unless they already scrolled or the page fits
    const t = setTimeout(() => setShow(scrollY <= 40 && document.documentElement.scrollHeight > innerHeight + 40), 1200);
    const onScroll = () => {
      if (scrollY > 40) {
        clearTimeout(t);
        setShow(false);
        removeEventListener("scroll", onScroll);
      }
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => (clearTimeout(t), removeEventListener("scroll", onScroll));
  }, []);

  // wrapper centers it, so the pill's own hover/press transforms stay free
  return (
    <div className={`pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center transition-opacity duration-300 ${show ? "opacity-100" : "opacity-0"}`} aria-hidden={!show}>
      <button
        type="button"
        onClick={() => scrollBy({ top: innerHeight * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
        className={`pill bg-plum text-sand ring-2 ring-sand ring-inset ${show ? "pointer-events-auto" : ""}`}
        tabIndex={show ? 0 : -1}
      >
        More below
        <ArrowDown className="scroll-cue-arrow size-4" aria-hidden />
      </button>
    </div>
  );
}
