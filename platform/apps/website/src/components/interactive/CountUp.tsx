"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows the final figure by default (server HTML, search engines, no-JS and reduced-motion visitors).
 * When the figure starts off-screen it resets to 0 and counts up the first time it scrolls into view;
 * a figure that is already visible on load is left alone, so nothing flashes.
 */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", duration = 1600 }: { to: number; decimals?: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(to);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    let raf = 0;
    let armed = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (!armed) {
          // First report: visible now → keep the final figure; off-screen → wait and count up later.
          armed = true;
          if (entry.isIntersecting) {
            io.disconnect();
            return;
          }
          setValue(0);
          return;
        }
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          setValue(to * (1 - Math.pow(1 - t, 4)));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {/* Screen readers get the final value straight away */}
      <span className="sr-only">
        {prefix}
        {to.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
        {suffix}
      </span>
      <span aria-hidden="true">
        {prefix}
        {value.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
        {suffix}
      </span>
    </span>
  );
}
