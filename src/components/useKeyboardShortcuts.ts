"use client";

import { useEffect } from "react";
import type { SimulationController } from "@/lib/sim/controller";
import { clockOf } from "@/lib/sim/jams";

/** Spoken confirmation for actions that have no visible control of their own (B, R). */
export function brakeNotice(ctrl: SimulationController, id: number): string {
  const car = ctrl.getCar(id);
  return car ? `Car ${id} braked at ${clockOf(car.pos, ctrl.L)} o'clock.` : "No driver to brake.";
}

/** Space play/pause, ←/→ step, B (hold) stop a random driver, S smooth drivers, R start over. Plan §9. */
export function useKeyboardShortcuts(ctrl: SimulationController, notify: (msg: string) => void) {
  useEffect(() => {
    let keyHeld = -1; // driver held by the B key
    const letGo = () => {
      if (keyHeld >= 0) ctrl.release(keyHeld);
      keyHeld = -1;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.closest("textarea, select, [contenteditable='true'], input:not([type='range'])")) return;
      const onRange = t instanceof HTMLInputElement && t.type === "range";
      const onButton = !!t?.closest("button, a, [role='switch']");

      switch (e.key) {
        case " ":
          if (onButton) return; // native activation, or it would fire twice
          e.preventDefault();
          ctrl.toggle();
          return;
        case "ArrowLeft":
        case "ArrowRight":
          if (onRange) return; // the slider owns its arrows
          e.preventDefault();
          ctrl.pause();
          if (e.key === "ArrowLeft") ctrl.stepBack();
          else ctrl.stepForward();
          return;
      }
      if (e.repeat) return;
      switch (e.key.toLowerCase()) {
        case "b": {
          // held B = held brake, same as pressing a driver on the ring
          letGo();
          const id = ctrl.brakeRandomLeader();
          if (id >= 0) ctrl.hold(id);
          keyHeld = id;
          notify(brakeNotice(ctrl, id));
          return;
        }
        case "s": {
          const on = !ctrl.effectiveParams().smooth;
          ctrl.setSmooth(on);
          notify(`Smooth drivers ${on ? "on" : "off"}.`);
          return;
        }
        case "r":
          ctrl.reset();
          notify("Started over with a new random seed.");
          return;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "b") letGo();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", letGo); // a key released in another window never sends keyup here
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", letGo);
      letGo();
    };
  }, [ctrl, notify]);
}
