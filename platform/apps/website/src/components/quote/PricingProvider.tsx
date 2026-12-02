"use client";

import { createContext, useContext, type ReactNode } from "react";
import { fallbackPricing, type PricingData } from "@/config/pricing";

const PricingContext = createContext<PricingData>(fallbackPricing);

/** Live quote-estimator pricing (admin portal → API) for the wizard. Falls back to the built-in copy. */
export function PricingProvider({ pricing, children }: { pricing: PricingData; children: ReactNode }) {
  return <PricingContext.Provider value={pricing}>{children}</PricingContext.Provider>;
}

export const usePricing = (): PricingData => useContext(PricingContext);
