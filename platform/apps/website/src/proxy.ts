import { NextResponse, type NextRequest } from "next/server";
import type { RedirectRule } from "@nxtgen/landing-page-contract";
import { PREVIEW_COOKIE } from "@/lib/cms/preview-cookie";

/**
 * Runs before every page renders:
 *  1. Redirects managed in the admin portal (Website → Redirects), e.g. old URLs from a previous site.
 *  2. A real 404 status for URLs that don't exist. With Cache Components the prerendered shell is sent
 *     with 200 before a page's notFound() runs (Next docs: streaming → "The HTTP contract"), so crawlers
 *     would see a soft 404. Unknown paths are rewritten here to an unmatched route, which Next answers
 *     with the not-found page and status 404.
 *
 * Lists are fetched from the public API and kept in memory for a minute. If the API is down the site
 * keeps working: no redirects, and every path is let through (fail open).
 */
const TTL_MS = 60_000;
const api = () => process.env.NXTGEN_API_URL?.replace(/\/$/, "");

async function fetchJson<T>(path: string): Promise<{ status: number; data?: T }> {
  const res = await fetch(`${api()}/public/v1${path}`, { signal: AbortSignal.timeout(2000) });
  return { status: res.status, data: res.ok ? ((await res.json()) as T) : undefined };
}

// ------------------------------------------------------------------ redirects
let redirectCache: { at: number; rules: Map<string, RedirectRule> } | null = null;

async function rules(): Promise<Map<string, RedirectRule>> {
  if (redirectCache && Date.now() - redirectCache.at < TTL_MS) return redirectCache.rules;
  if (!api()) return new Map();
  try {
    const { status, data } = await fetchJson<RedirectRule[]>("/redirects");
    if (!data) throw new Error(String(status));
    redirectCache = { at: Date.now(), rules: new Map(data.map((r) => [normalise(r.from), r])) };
  } catch {
    redirectCache = { at: Date.now(), rules: redirectCache?.rules ?? new Map() };
  }
  return redirectCache.rules;
}

const normalise = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p).toLowerCase();

// ------------------------------------------------------------------ known paths
/** Routes the website always has, whatever the CMS holds. */
const BUILT_IN = new Set(["/", "/services", "/areas", "/about", "/contact", "/blog", "/get-a-quote", "/our-work", "/air-conditioning-cost"]);
/** Files and metadata routes served by Next itself (robots.ts, sitemap.ts, favicon.ico, icon*, opengraph-image.tsx),
 *  llms.txt (app/llms.txt/route.ts), and search-engine ownership files in public/ (BingSiteAuth.xml, the IndexNow key file). */
const NEXT_FILES = /^\/(?:robots\.txt|llms\.txt|sitemap\.xml|BingSiteAuth\.xml|29c55a70c7becd947d00658f44496883\.txt|favicon\.ico|icon\d*\.(?:svg|png|ico|jpe?g)|(?:opengraph|twitter)-image(?:[-.][\w.-]*)?|apple-icon[\w.-]*|manifest\.(?:json|webmanifest))$/;
/** Detail routes and the API endpoint that knows whether a slug exists (noindex pages included). */
const DETAIL: Record<string, string> = { services: "/services/", areas: "/areas/", blog: "/posts/", "our-work": "/projects/" };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

let sitemapCache: { at: number; paths: Set<string> } | null = null;
const existsCache = new Map<string, { at: number; exists: boolean }>();

async function sitemapPaths(): Promise<Set<string>> {
  if (sitemapCache && Date.now() - sitemapCache.at < TTL_MS) return sitemapCache.paths;
  try {
    const { data } = await fetchJson<{ path: string }[]>("/sitemap");
    if (data) sitemapCache = { at: Date.now(), paths: new Set(data.map((e) => e.path)) };
  } catch {
    // keep the previous list (or none): unknown paths are then checked one by one
  }
  return sitemapCache?.paths ?? new Set();
}

/** true / false when the API answered; null when it couldn't be asked (then the path is let through). */
async function pathExists(pathname: string): Promise<boolean | null> {
  if (BUILT_IN.has(pathname) || NEXT_FILES.test(pathname)) return true;
  const segments = pathname.split("/").slice(1);
  if (segments.length > 2) return null; // no route matches: Next already answers 404
  const [first = "", second] = segments;
  const endpoint = second === undefined ? `/pages/${first}` : DETAIL[first] ? `${DETAIL[first]}${second}` : null;
  if (!endpoint) return null; // not a CMS route: leave it to Next
  if (!SLUG.test(second ?? first)) return false; // CMS slugs are lowercase-hyphenated (catches /Services, /llms.txt)
  if (!api()) return null;
  if ((await sitemapPaths()).has(pathname)) return true;

  const hit = existsCache.get(pathname);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.exists;
  try {
    const { status } = await fetchJson(endpoint);
    if (status !== 200 && status !== 404) return null;
    if (existsCache.size > 500) existsCache.clear();
    existsCache.set(pathname, { at: Date.now(), exists: status === 200 });
    return status === 200;
  } catch {
    return null;
  }
}

/** An address no route matches: Next renders app/not-found.tsx with a 404 status, under the visitor's URL. */
const NOT_FOUND_PATH = "/__not-found__/404";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rule = (await rules()).get(normalise(pathname));
  if (rule) {
    const target = new URL(rule.to, request.nextUrl.origin);
    const samePath = target.origin === request.nextUrl.origin && normalise(target.pathname) === normalise(pathname);
    if (!samePath) {
      if (target.origin === request.nextUrl.origin && !rule.to.includes("?")) target.search = request.nextUrl.search;
      return NextResponse.redirect(target, [301, 302, 307, 308].includes(rule.status) ? rule.status : 301);
    }
  }
  // Editors previewing drafts may open pages that aren't published yet.
  if (request.cookies.has(PREVIEW_COOKIE)) return NextResponse.next();
  if ((await pathExists(pathname)) === false) return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
  return NextResponse.next();
}

export const config = {
  // Pages and root-level files: skip Next internals, API routes and the static asset folders.
  matcher: ["/((?!_next/|api/|illustrations/|brand/).*)"],
};
