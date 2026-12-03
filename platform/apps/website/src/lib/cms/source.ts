import "server-only";
import { createLandingClient, type LandingClient } from "@nxtgen/landing-page-contract";
import snapshotJson from "@/content/cms-snapshot.json";

/** Saved copy of the CMS (platform/scripts/snapshot-site-content.mjs). Rendered when the API is unavailable. */
export const snapshot = snapshotJson as unknown as CmsSnapshot;

export interface CmsSnapshot {
  savedAt: string;
  layout: Awaited<ReturnType<LandingClient["layout"]>>;
  pages: Record<string, Awaited<ReturnType<LandingClient["page"]>>>;
  services: Awaited<ReturnType<LandingClient["services"]>>;
  serviceDetails: Record<string, Awaited<ReturnType<LandingClient["service"]>>>;
  areas: Awaited<ReturnType<LandingClient["areas"]>>;
  areaDetails: Record<string, Awaited<ReturnType<LandingClient["area"]>>>;
  testimonials: Awaited<ReturnType<LandingClient["testimonials"]>>;
  faqs: Awaited<ReturnType<LandingClient["faqs"]>>;
  faqsByCategory: Record<string, Awaited<ReturnType<LandingClient["faqs"]>>>;
  statistics: Awaited<ReturnType<LandingClient["statistics"]>>;
  reviewSummary: Awaited<ReturnType<LandingClient["reviewSummary"]>>;
  posts: Awaited<ReturnType<LandingClient["posts"]>>;
  postDetails: Record<string, Awaited<ReturnType<LandingClient["post"]>>>;
  sitemap: Awaited<ReturnType<LandingClient["sitemap"]>>;
  /** Added later: older snapshots don't have it (the wizard then uses src/config/pricing.ts). */
  quoteEstimator?: Awaited<ReturnType<LandingClient["quoteEstimator"]>>;
  /** Added later (Our work): older snapshots don't have it. */
  projects?: Awaited<ReturnType<LandingClient["projects"]>>;
}

export const apiConfigured = () => !!process.env.NXTGEN_API_URL;

export const api = () =>
  createLandingClient({
    baseUrl: process.env.NXTGEN_API_URL!,
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }),
  });

/** Not-found from the API (as opposed to the API being unreachable). */
export const isNotFound = (e: unknown) => (e as { status?: number })?.status === 404;

/**
 * Live data from the CMS API; the snapshot when the API is not configured or unreachable.
 * A genuine 404 is returned as `null` (the page really doesn't exist) and never falls back.
 */
export async function fromCms<T>(what: string, load: (c: LandingClient) => Promise<T>, fallback: () => T): Promise<T> {
  if (!apiConfigured()) return fallback();
  try {
    return await load(api());
  } catch (error) {
    if (isNotFound(error)) throw error;
    console.warn(`[cms] ${what}: API unavailable, serving saved snapshot (${(error as Error).message})`);
    return fallback();
  }
}
