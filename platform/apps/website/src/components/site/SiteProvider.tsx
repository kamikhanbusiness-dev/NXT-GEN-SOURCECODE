"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteView } from "@/lib/cms/site-view";

const SiteContext = createContext<SiteView | null>(null);

/** Makes CMS site settings (phone, menus, nav …) available to client components. */
export function SiteProvider({ site, children }: { site: SiteView; children: ReactNode }) {
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteView {
  const site = useContext(SiteContext);
  if (!site) throw new Error("useSite must be used inside <SiteProvider>");
  return site;
}
