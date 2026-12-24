"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";

/** Red strip that cycles through short trust messages. */
export function Ticker({ messages }: { messages: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 2800);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <div className="overflow-hidden border-y border-white/5 bg-navy-900 text-white" aria-live="off">
      <p key={i} className="flex h-11 animate-ticker items-center justify-center gap-2.5 text-[0.9375rem] font-medium tracking-[-0.005em] text-white/90">
        <span className="grid size-5 place-items-center rounded-full bg-brand-400/15 ring-1 ring-brand-400/30"><Icon name="check" className="size-3 text-brand-300" strokeWidth={3} /></span>
        {messages[i]}
      </p>
    </div>
  );
}
