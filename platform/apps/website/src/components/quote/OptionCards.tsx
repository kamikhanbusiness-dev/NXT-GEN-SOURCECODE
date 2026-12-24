"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { FieldError } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";

export type Option<T extends string> = { value: T; label: string; hint?: string; icon?: IconName; badge?: string };

/** shadcn-style radio dot: hairline ring, filled with a white centre when chosen. */
function RadioDot({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-[1.125rem] shrink-0 place-items-center rounded-full border shadow-xs transition-colors duration-200 ${
        checked ? "border-secondary bg-secondary" : "border-input bg-white group-hover:border-navy-900/35"
      }`}
    >
      <span className={`size-1.5 rounded-full bg-white transition-transform duration-200 ${checked ? "scale-100" : "scale-0"}`} />
    </span>
  );
}

/**
 * Radio group as shadcn "radio cards": hairline border, icon in a small tile, label + hint, radio dot.
 * Real radio inputs underneath, so arrow keys and screen readers work out of the box.
 */
export function OptionCards<T extends string>({
  legend,
  description,
  options,
  value,
  onChange,
  columns = 2,
  size = "md",
  error,
  legendClassName,
  onPick,
  hotkeys = false,
}: {
  legend: ReactNode;
  description?: ReactNode;
  options: Option<T>[];
  value: T | "";
  onChange: (v: T) => void;
  columns?: 2 | 3 | 4;
  size?: "sm" | "md";
  error?: string;
  /** Replaces the default legend style (e.g. "sr-only" when the screen heading already asks the question). */
  legendClassName?: string;
  /** A deliberate choice: a tap or click (not arrow keys), or a number key. Used to move on automatically. */
  onPick?: (v: T) => void;
  /** Number keys 1–9 choose an option (shown as key hints on devices with a mouse). */
  hotkeys?: boolean;
}) {
  const name = useId();
  // Latest options/handlers for the key listener, without re-subscribing on every render.
  const live = useRef({ options, onChange, onPick });
  useEffect(() => {
    live.current = { options, onChange, onPick };
  });
  useEffect(() => {
    if (!hotkeys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("textarea, select, [contenteditable=true], [role=listbox], input:not([type=radio]):not([type=checkbox])")) return;
      const i = Number(e.key) - 1;
      const o = live.current.options[i];
      if (!Number.isInteger(i) || !o) return;
      e.preventDefault();
      live.current.onChange(o.value);
      live.current.onPick?.(o.value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkeys]);
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  const sm = size === "sm";
  return (
    <fieldset>
      <legend className={legendClassName ?? "font-display text-base font-semibold tracking-[-0.01em] text-navy-900 sm:text-[1.0625rem]"}>{legend}</legend>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className={`mt-3.5 grid gap-2.5 ${sm ? "grid-cols-2" : ""} ${cols}`}>
        {options.map((o, i) => {
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              // detail > 0: a real tap/click. Arrow keys also "click" the radio, but with detail 0.
              onClick={(e) => e.detail > 0 && onPick?.(o.value)}
              className={`group relative flex cursor-pointer items-center rounded-xl border bg-white shadow-xs transition-[border-color,background-color,box-shadow] duration-200 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 ${
                sm ? "min-h-[3.25rem] gap-2.5 px-3.5 py-2.5" : o.hint || o.icon ? "min-h-[4.5rem] gap-3.5 p-4" : "min-h-14 gap-3.5 px-4 py-3"
              } ${
                checked
                  ? "border-secondary bg-brand-50/70 shadow-[0_0_0_1px_var(--color-secondary),0_6px_20px_-10px_rgb(31_117_179/0.5)]"
                  : "border-border hover:border-navy-900/20 hover:bg-slate-50/70"
              }`}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              {o.icon && (
                <span
                  className={`shrink-0 place-items-center rounded-lg border transition-colors duration-200 ${sm ? "hidden size-8 sm:grid" : "grid size-10"} ${
                    checked ? "border-secondary bg-secondary text-white" : "border-border bg-white text-navy-900/70 group-hover:text-navy-900"
                  }`}
                >
                  <Icon name={o.icon} className={sm ? "size-4" : "size-5"} strokeWidth={1.8} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className={`block leading-snug font-medium text-pretty text-navy-900 ${sm ? "text-sm sm:text-[0.9375rem]" : "text-[0.9375rem]"}`}>{o.label}</span>
                {o.hint && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{o.hint}</span>}
              </span>
              {o.badge && (
                <Badge variant="outline" className="h-6 border-accent-600/20 bg-accent-600/[0.06] px-2 text-xs font-semibold text-accent-700">
                  {o.badge}
                </Badge>
              )}
              {hotkeys && !checked && i < 9 ? (
                <>
                  <kbd aria-hidden="true" className="hidden size-[1.375rem] shrink-0 place-items-center rounded-md border border-border bg-slate-50 font-mono text-xs font-medium text-navy-900/60 shadow-xs [@media(pointer:fine)]:grid">
                    {i + 1}
                  </kbd>
                  <span className="contents [@media(pointer:fine)]:hidden">
                    <RadioDot checked={false} />
                  </span>
                </>
              ) : (
                <RadioDot checked={checked} />
              )}
            </label>
          );
        })}
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}

/** Compact pill-style segmented control, used inside room cards. */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: ReactNode;
  options: { value: T; label: string; title?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-navy-900">{legend}</legend>
      <div className="flex rounded-lg bg-slate-100 p-1 ring-1 ring-navy-900/[0.04] ring-inset">
        {options.map((o) => (
          <label
            key={o.value}
            title={o.title}
            className={`flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-md px-2 text-sm font-medium transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
              value === o.value ? "bg-white text-navy-900 shadow-xs ring-1 ring-navy-900/[0.06]" : "text-slate-600 hover:text-navy-900"
            }`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
