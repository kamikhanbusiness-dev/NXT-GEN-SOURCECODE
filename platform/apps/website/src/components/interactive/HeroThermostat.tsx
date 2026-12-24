"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { BorderBeam } from "@/components/magicui/border-beam";
import { NumberTicker } from "@/components/magicui/number-ticker";

/*
 * The 21° idea as a thermostat in the home hero, and the "mood" of the whole site.
 *
 * - It plays a slow loop on its own (21° → 16° → 28° → 21°). The temperature sets --vibe-cool / --vibe-warm on
 *   <html>, and globals.css derives the hero sky, light section tints, skyline windows and glows from them, so
 *   the site drifts from icy blue to sunset peach and back.
 * - Visitors take over at any time: drag or tap the dial, arrow / Page / Home / End keys, or − and +. The loop
 *   then stops. A pause / play button satisfies WCAG 2.2.2 (auto-moving content longer than 5 seconds).
 * - The loop never starts with prefers-reduced-motion, pauses while the dial is off screen or the tab is hidden,
 *   and the mood resets to neutral when the visitor leaves the home page.
 * - Server-rendered at 21° (both mood values 0%), so it adds no layout shift and never holds up the H1 (LCP).
 */

const MIN = 16;
const MAX = 28;
const IDEAL = 21;
const SWEEP = 270; // degrees of arc, gap at the bottom
const START = -SWEEP / 2;

/** One full loop: down to cool, up through 21° to warm, back to 21°. */
const LOOP = [21, 20, 19, 18, 17, 16, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 28, 27, 26, 25, 24, 23, 22];
const STEP_MS = 1300;
const START_DELAY_MS = 2200;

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
  if (t < IDEAL) return { word: "Cooling", icon: "snowflake" as const, chip: "bg-brand-50 text-brand-700" };
  if (t > IDEAL) return { word: "Heating", icon: "sun" as const, chip: "bg-orange-50 text-orange-800" };
  return { word: "Just right", icon: "check" as const, chip: "bg-emerald-50 text-emerald-800" };
}

function setMood(t: number) {
  const root = document.documentElement.style;
  const cool = t < IDEAL ? (IDEAL - t) / (IDEAL - MIN) : 0;
  const warm = t > IDEAL ? (t - IDEAL) / (MAX - IDEAL) : 0;
  root.setProperty("--vibe-cool", `${Math.round(cool * 100)}%`);
  root.setProperty("--vibe-warm", `${Math.round(warm * 100)}%`);
}

export function HeroThermostat() {
  const [temp, setTemp] = useState(IDEAL);
  const [playing, setPlaying] = useState(false); // turned on after mount unless the visitor prefers reduced motion
  const [announce, setAnnounce] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const step = useRef(0);
  const visible = useRef(true);
  const userControlled = useRef(false); // set by any direct input; the delayed auto-start must not override it

  // The site mood follows the temperature; back to neutral when the hero unmounts (leaving the home page).
  useEffect(() => setMood(temp), [temp]);
  useEffect(() => () => setMood(IDEAL), []);

  // Start the loop after a short pause, unless the visitor prefers reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => !userControlled.current && setPlaying(true), START_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  // Only advance while the thermostat is on screen and the tab is visible.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (!visible.current || document.hidden) return;
      step.current = (step.current + 1) % LOOP.length;
      setTemp(LOOP[step.current]);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [playing]);

  /** Any direct control by the visitor ends the demo loop. */
  const take = useCallback((t: number, speak = false) => {
    userControlled.current = true;
    setPlaying(false);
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
    take(MIN + ((deg - START) / SWEEP) * (MAX - MIN));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 };
    if (e.key in keys) take(temp + keys[e.key]);
    else if (e.key === "Home") take(MIN);
    else if (e.key === "End") take(MAX);
    else return;
    e.preventDefault();
  };

  const m = mode(temp);
  const a = angleOf(temp);
  const [kx, ky] = point(a);
  const fill = temp < IDEAL ? "var(--color-brand-500)" : temp > IDEAL ? "#f97316" : "var(--color-navy-900)";

  return (
    <div
      ref={rootRef}
      className="relative inline-flex items-center gap-3 rounded-[1.75rem] bg-white/85 p-2.5 pr-3 shadow-lift ring-1 ring-navy-900/8 backdrop-blur-md sm:gap-4 sm:pr-4"
    >
      <BorderBeam size={80} duration={8} colorFrom="var(--vibe-glow)" colorTo="var(--color-accent-500)" borderWidth={1.5} />

      <div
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
        className="relative size-[5.25rem] shrink-0 cursor-grab touch-none rounded-full select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400 active:cursor-grabbing sm:size-24"
      >
        <svg viewBox="0 0 120 120" className="size-full" aria-hidden="true">
          <path d={arc(START, -START)} fill="none" stroke="var(--color-navy-900)" strokeOpacity={0.08} strokeWidth={9} strokeLinecap="round" />
          {temp > MIN && <path d={arc(START, a)} fill="none" stroke={fill} strokeWidth={9} strokeLinecap="round" className="transition-[stroke] duration-500" />}
          {/* 21° tick: the house setting */}
          {(() => {
            const [x1, y1] = point(angleOf(IDEAL), R - 10);
            const [x2, y2] = point(angleOf(IDEAL), R - 16);
            return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-navy-900)" strokeOpacity={0.3} strokeWidth={2} strokeLinecap="round" />;
          })()}
          <circle cx={kx} cy={ky} r={8} fill="#fff" stroke={fill} strokeWidth={3} className="transition-[stroke] duration-500" />
        </svg>
        <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span className="flex items-start font-display leading-none font-extrabold text-navy-900">
            <NumberTicker value={temp} startValue={IDEAL} className="text-[1.9rem] tracking-tight text-navy-900 sm:text-[2.15rem]" />
            <span className="mt-0.5 text-base">°</span>
          </span>
        </span>
      </div>

      <div className="min-w-0 text-left">
        <p className="font-display text-base leading-tight font-bold text-navy-900 sm:text-lg">Set your perfect temperature</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap transition-colors duration-500 ${m.chip}`}>
            <Icon name={m.icon} className="size-3.5" strokeWidth={2.5} /> {m.word}
          </span>
          <span className="hidden text-sm text-ink/70 sm:inline">We cool and heat</span>
        </p>
      </div>

      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:items-center">
        <div className="flex gap-1.5">
          <StepButton label="Cooler, 1 degree" icon="minus" onClick={() => take(temp - 1, true)} disabled={temp <= MIN} />
          <StepButton label="Warmer, 1 degree" icon="plus" onClick={() => take(temp + 1, true)} disabled={temp >= MAX} />
        </div>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-pressed={playing}
          aria-label="Temperature demo playing"
          title={playing ? "Pause the temperature demo" : "Play the temperature demo"}
          className="grid size-11 place-items-center self-center rounded-full bg-navy-900 text-white transition-colors hover:bg-navy-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-4 translate-x-px" fill="currentColor" aria-hidden="true">
              <path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z" />
            </svg>
          )}
        </button>
      </div>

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
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-ice text-navy-900 ring-1 ring-navy-900/8 transition-colors hover:bg-ice-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:opacity-35"
    >
      <Icon name={icon} className="size-5" strokeWidth={2.5} />
    </button>
  );
}
