"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { quoteEstimatorSchema } from "@nxtgen/landing-page-contract";
import { fallbackPricing, type PricingData } from "@/config/pricing";

type Ctx = { pricing: PricingData; preview: boolean };
const PricingContext = createContext<Ctx>({ pricing: fallbackPricing, preview: false });

/** The admin portal's origin: the only page allowed to frame /get-a-quote and send it preview settings. */
const adminOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_ADMIN_URL ? new URL(process.env.NEXT_PUBLIC_ADMIN_URL).origin : null;
  } catch {
    return null;
  }
})();

export const PREVIEW_MESSAGE = "nxtgen:estimator-preview";
export const PREVIEW_READY = "nxtgen:estimator-preview-ready";

/** True inside the admin portal's Quote estimator preview (framed, ?preview=estimator). */
const isPreviewWindow = () =>
  !!adminOrigin && window.parent !== window && new URLSearchParams(window.location.search).get("preview") === "estimator";
const noSubscribe = () => () => {};

/**
 * Live quote-estimator pricing (admin portal → API) for the wizard; falls back to the built-in copy.
 * In the admin preview, the owner's unsaved settings replace it as they type. They are accepted only
 * from the admin portal's origin and validated with the same schema the API uses.
 */
export function PricingProvider({ pricing, children }: { pricing: PricingData; children: ReactNode }) {
  const preview = useSyncExternalStore(noSubscribe, isPreviewWindow, () => false);
  const [draft, setDraft] = useState<PricingData | null>(null);

  useEffect(() => {
    if (!preview || !adminOrigin) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== adminOrigin || e.source !== window.parent) return;
      const msg = e.data as { type?: string; data?: unknown } | null;
      if (msg?.type !== PREVIEW_MESSAGE) return;
      const parsed = quoteEstimatorSchema.safeParse(msg.data);
      if (parsed.success) setDraft(parsed.data);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: PREVIEW_READY }, adminOrigin);
    return () => window.removeEventListener("message", onMessage);
  }, [preview]);

  return <PricingContext.Provider value={{ pricing: draft ?? pricing, preview }}>{children}</PricingContext.Provider>;
}

export const usePricing = (): PricingData => useContext(PricingContext).pricing;
/** In the admin preview: nothing is sent or remembered. */
export const useEstimatorPreview = (): boolean => useContext(PricingContext).preview;
