/**
 * IndexNow: tells Bing (and through it Copilot / ChatGPT search, plus Yandex, Seznam, Naver) the moment
 * a page is published or changed, instead of waiting for the next crawl. https://www.indexnow.org
 *
 * The key is public by design: search engines check ownership by fetching /<key>.txt from the site
 * (public/29c55a70c7becd947d00658f44496883.txt; proxy.ts lets it through).
 */
export const INDEXNOW_KEY = "29c55a70c7becd947d00658f44496883";

/** Pages whose lastModified falls inside this window are treated as just changed. */
const RECENT_MS = 15 * 60_000;
const ENDPOINT = "https://api.indexnow.org/indexnow";

type SitemapEntry = { path: string; lastModified?: string };

/**
 * Submit the URLs that changed in the last few minutes. Called after a CMS revalidation; the webhook
 * doesn't say what changed, so the fresh sitemap's lastModified dates decide. Never throws.
 */
export async function submitRecentChanges(log: (m: string) => void = console.warn): Promise<number> {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const api = process.env.NXTGEN_API_URL?.replace(/\/$/, "");
  // Only the indexable production site: never previews, staging or local runs.
  if (!site || !api || process.env.NXTGEN_ALLOW_INDEXING === "false" || !site.startsWith("https://")) return 0;
  try {
    const res = await fetch(`${api}/public/v1/sitemap`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`sitemap ${res.status}`);
    const entries = (await res.json()) as SitemapEntry[];
    const since = Date.now() - RECENT_MS;
    const urlList = entries
      .filter((e) => e.lastModified && Date.parse(e.lastModified) >= since)
      .map((e) => `${site}${e.path === "/" ? "" : e.path}`);
    if (urlList.length === 0) return 0;

    const submit = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(site).host, key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(10_000),
    });
    // 200 = accepted, 202 = accepted, key check pending. Anything else is worth a log line, not a failure.
    if (submit.status !== 200 && submit.status !== 202) throw new Error(`indexnow ${submit.status}`);
    return urlList.length;
  } catch (err) {
    log(`IndexNow submit skipped: ${err instanceof Error ? err.message : String(err)}`);
    return 0;
  }
}
