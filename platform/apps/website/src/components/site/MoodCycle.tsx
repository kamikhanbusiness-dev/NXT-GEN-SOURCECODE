"use client";

import { useEffect } from "react";

/** neutral → cool → neutral → warm, one step every STEP_MS (see "Site mood" in globals.css). */
const MOODS = ["cool", "", "warm", ""] as const;
const FIRST_MS = 6_000;
const STEP_MS = 15_000;
/** A step waits until the visitor has been idle this long, so the page never restyles under a tap or scroll. */
const QUIET_MS = 2_500;

export function MoodCycle() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    let i = 0;
    let lastInput = 0;
    let timer: ReturnType<typeof setTimeout>;
    const onInput = () => {
      lastInput = performance.now();
    };
    const step = () => {
      const quietFor = performance.now() - lastInput;
      if (document.hidden || quietFor < QUIET_MS) {
        timer = setTimeout(step, document.hidden ? STEP_MS : QUIET_MS - quietFor + 50);
        return;
      }
      const mood = MOODS[i++ % MOODS.length];
      if (mood) root.dataset.mood = mood;
      else delete root.dataset.mood;
      timer = setTimeout(step, STEP_MS);
    };
    const opts = { passive: true, capture: true } as const;
    const events = ["pointerdown", "keydown", "wheel", "touchmove", "scroll"] as const;
    for (const e of events) window.addEventListener(e, onInput, opts);
    timer = setTimeout(step, FIRST_MS);
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, onInput, opts);
      delete root.dataset.mood;
    };
  }, []);
  return null;
}
