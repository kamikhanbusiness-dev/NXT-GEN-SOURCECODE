import { NextResponse, type NextRequest } from "next/server";
import type { RedirectRule } from "@nxtgen/landing-page-contract";

/**
 * Redirects managed in the admin portal (Website → Redirects), e.g. old URLs from a previous site.
 * Rules are fetched from the public API and kept in memory for a minute; if the API is down the
 * site keeps working without them.
 */
const TTL_MS = 60_000;
let cache: { at: number; rules: Map<string, RedirectRule> } | null = null;

async function rules(): Promise<Map<string, RedirectRule>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rules;
  const base = process.env.NXTGEN_API_URL;
  if (!base) return new Map();
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/public/v1/redirects`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(String(res.status));
    const list = (await res.json()) as RedirectRule[];
    cache = { at: Date.now(), rules: new Map(list.map((r) => [normalise(r.from), r])) };
  } catch {
    cache = { at: Date.now(), rules: cache?.rules ?? new Map() };
  }
  return cache.rules;
}

const normalise = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p).toLowerCase();

export async function proxy(request: NextRequest) {
  const rule = (await rules()).get(normalise(request.nextUrl.pathname));
  if (!rule) return NextResponse.next();
  const target = new URL(rule.to, request.nextUrl.origin);
  if (target.origin === request.nextUrl.origin && normalise(target.pathname) === normalise(request.nextUrl.pathname)) return NextResponse.next();
  if (target.origin === request.nextUrl.origin && !rule.to.includes("?")) target.search = request.nextUrl.search;
  return NextResponse.redirect(target, [301, 302, 307, 308].includes(rule.status) ? rule.status : 301);
}

export const config = {
  // Pages only: skip Next internals, API routes, and files with an extension.
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
