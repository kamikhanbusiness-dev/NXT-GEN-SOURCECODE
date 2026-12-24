"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/ui/icon";

/*
 * The 21° idea as a small thermostat in the home hero. Turning it tints the hero sky from cool blue (16°)
 * through the usual sky (21°) to a warm peach (28°), because the systems NXTGEN fits both cool and heat.
 *
 * - Server-rendered at 21°, which matches the sky exactly, so it adds no layout shift and never holds up
 *   the heading, buttons or skyline (the page's LCP is the H1).
 * - The dial is an ARIA slider: drag or tap it, use the arrow / Page / Home / End keys, or the − and + buttons.
 * - The tint is a CSS custom property on the hero section ([data-hero]); its transition is switched off
 *   by the global prefers-reduced-motion rule.
 */

const MIN = 16;
const MAX = 28;
const IDEAL = 21;
const SWEEP = 270; // degrees of arc, gap at the bottom
const START = -SWEEP / 2;

const R = 46;
const C = 60;

const clamp = (t: number) => Math.min(MAX, Math.max(MIN, Math.round(t)));
const angleOf = (t: number) => START + ((t - MIN) / (MAX - MIN)) * SWEEP;
const point = (deg: number, r = R) => {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)] as const;
};
function arc(from: number, to: number) {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M ${x1} ${y1} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

function mode(t: number) {
  if (t < IDEAL) return { word: "Cooling", tone: "text-brand-700" };
  if (t > IDEAL) return { word: "Heating", tone: "text-accent-700" };
  return { word: "Just right", tone: "text-navy-900" };
}

export function HeroThermostat() {
  const [temp, setTemp] = useState(IDEAL);
  const [announce, setAnnounce] = useState("");
  const dialRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // Tint the hero: 0% mix at 21°, full cool tint at 16°, full warm tint at 28°.
  useEffect(() => {
    const hero = dialRef.current?.closest<HTMLElement>("[data-hero]");
    if (!hero) return;
    const cool = temp < IDEAL;
    const pct = cool ? (IDEAL - temp) / (IDEAL - MIN) : (temp - IDEAL) / (MAX - IDEAL);
    hero.style.setProperty("--hero-tint", cool ? "var(--color-hero-cool)" : "var(--color-hero-warm)");
    hero.style.setProperty("--hero-mix", `${Math.round(pct * 100)}%`);
  }, [temp]);

  const set = useCallback((t: number, speak = false) => {
    const next = clamp(t);
    setTemp(next);
    if (speak) setAnnounce(`${next} degrees, ${mode(next).word.toLowerCase()}`);
  }, []);

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 at the top, clockwise positive
    if (deg > SWEEP / 2) deg = SWEEP / 2; // the gap at the bottom snaps to the nearer end
    if (deg < -SWEEP / 2) deg = -SWEEP / 2;
    set(MIN + ((deg - START) / SWEEP) * (MAX - MIN));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 };
    if (e.key in step) set(temp + step[e.key]);
    else if (e.key === "Home") set(MIN);
    else if (e.key === "End") set(MAX);
    else return;
    e.preventDefault();
  };

  const m = mode(temp);
  const a = angleOf(temp);
  const [kx, ky] = point(a);
  const fill = temp < IDEAL ? "var(--color-brand-500)" : temp > IDEAL ? "var(--color-accent-500)" : "var(--color-navy-900)";

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-[2rem] bg-white/75 p-2 pb-4 shadow-soft ring-1 ring-navy-900/8 sm:flex-row sm:gap-3 sm:rounded-full sm:pr-7 sm:pb-2">
      <div className="flex items-center gap-1">
        <StepButton label="Cooler" icon="minus" onClick={() => set(temp - 1, true)} disabled={temp <= MIN} />
        <div
          ref={dialRef}
          role="slider"
          tabIndex={0}
          aria-label="Room temperature"
          aria-valuemin={MIN}
          aria-valuemax={MAX}
          aria-valuenow={temp}
          aria-valuetext={`${temp} degrees Celsius, ${m.word.toLowerCase()}`}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            fromPointer(e);
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
          className="relative size-[4.75rem] shrink-0 cursor-grab touch-none rounded-full select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400 active:cursor-grabbing"
        >
          <svg viewBox="0 0 120 120" className="size-full" aria-hidden="true">
            <path d={arc(START, -START)} fill="none" stroke="var(--color-navy-900)" strokeOpacity={0.1} strokeWidth={9} strokeLinecap="round" />
            {temp > MIN && (
              <path d={arc(START, a)} fill="none" stroke={fill} strokeWidth={9} strokeLinecap="round" className="transition-[stroke] duration-300" />
            )}
            {/* 21° tick: the house setting */}
            {(() => {
              const [x1, y1] = point(angleOf(IDEAL), R - 9);
              const [x2, y2] = point(angleOf(IDEAL), R - 15);
              return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-navy-900)" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />;
            })()}
            <circle cx={kx} cy={ky} r={8} fill="#fff" stroke={fill} strokeWidth={3} />
          </svg>
          <span className="absolute inset-0 grid place-items-center font-display text-[1.45rem] leading-none font-extrabold text-navy-900 tabular-nums" aria-hidden="true">
            {temp}°
          </span>
        </div>
        <StepButton label="Warmer" icon="plus" onClick={() => set(temp + 1, true)} disabled={temp >= MAX} />
      </div>
      <p className="px-3 text-center text-base leading-snug sm:px-0 sm:text-left">
        <span className="block font-semibold text-navy-900">Set your perfect temperature</span>
        <span className={`font-semibold ${m.tone}`}>{m.word}</span>
        <span className="text-ink/75"> · we cool and heat</span>
      </p>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

function StepButton({ label, icon, onClick, disabled }: { label: string; icon: "minus" | "plus"; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${label}, 1 degree`}
      className="grid size-11 place-items-center rounded-full text-navy-900 transition-colors hover:bg-ice-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:opacity-35"
    >
      <Icon name={icon} className="size-5" strokeWidth={2.5} />
    </button>
  );
}
