# Performance / Core Web Vitals: nxtgenairconltd.com (lab, 2026-12-22)

**Suggested score: 74/100.** There is no field data (no CrUX, no Google credentials), so no metric is a field pass or fail.

| Metric | Lab status | Evidence |
|---|---|---|
| CLS | **Fail (0.30, "Poor")** on service and area pages | Reproduced on desktop and on a 412px viewport. Home 0, quote 0.002-0.017 |
| LCP | Pass in Lighthouse except one run; at risk on slow connections | Lighthouse mobile 1.1-3.0 s, desktop 0.7-1.4 s. Applied throttling 2.9-4.0 s |
| INP | Not measurable in lab. No consistent problem seen | Repeated clicks mostly 24-136 ms; one-off 272, 392 and 536 ms |
| TTFB | Variable | Plain requests 0.37-0.72 s; Lighthouse 0.27-1.9 s, one run 4.2 s |

## Method
- PageSpeed Insights API without a key: rate limited, no data.
- Lighthouse 13.8.0, local, through the bundled SSRF-guarded wrapper, performance category, simulated throttling. One run per page per form factor; three for home mobile.
- Playwright with Google Chrome: PerformanceObserver for LCP, layout shift and event timing. Mobile passes used 4x CPU (load passes also 150 ms latency and 1.6 Mbps). No forms were submitted.
- curl, 3 requests per page. Requests entered Vercel at `bom1` (Mumbai) and were served from `lhr1` (London), so UK visitors will probably see lower TTFB. This was not tested from the UK.

## Lighthouse results
| Page | Form | Score | LCP | CLS | TBT | TTFB |
|---|---|---|---|---|---|---|
| / (3 runs) | mobile | 96, 99, 98 | 2.0, 1.1, 1.6 s | 0 | 50-60 ms | 1.16, 0.33, 0.27 s |
| / | desktop | 98 | 0.7 s | 0 | 0 | 0.56 s |
| /services/installation | mobile | 85 | 3.0 s | 0 | 70 ms | 1.18 s |
| /services/installation | desktop | 71 | 1.1 s | **0.30** | 0 | 4.23 s |
| /areas/mansfield | mobile | 93 | 2.1 s | 0 | 60 ms | 0.51 s |
| /areas/mansfield | desktop | 72 | 1.4 s | **0.30** | 0 | 0.32 s |
| /get-a-quote | mobile | 92 | 1.9 s | 0 | 160 ms | 1.88 s |
| /get-a-quote | desktop | 97 | 0.8 s | 0.002 | 0 | 0.58 s |

## Findings

### 1. HIGH: the footer jumps on service and area pages (CLS 0.30)
- **Evidence:** the only large shifting element is `<footer>`, moving from y=658 to off-screen on desktop (1350x940) and from y=576 on a 412x823 viewport. Both are 0.30. Lighthouse mobile reported 0, and a mobile-emulation pass flagged the shift as following input, so phone exposure depends on when the swap paints.
- **Cause:** `app/services/[slug]/page.tsx:51` and `app/areas/[slug]/page.tsx:41` wrap the whole body in `<Suspense>`. The HTML paints the skeleton first and swaps the real content in afterwards. The skeleton is only `min-h-[70vh]` (`components/blocks/PageFallback.tsx:4`), so the footer is visible and then pushed down.
- **Scope:** 5 service and 13 area pages (measured on one of each). The same pattern is in `app/our-work/[slug]/page.tsx:43`, `app/blog/[slug]/page.tsx:46` and `app/[slug]/page.tsx:24` (not measured).
- **Fix:** in `PageFallback.tsx:4` change `min-h-[70vh]` to `min-h-screen`, which keeps the footer below the fold. Then re-measure. Longer term, try rendering prerendered slugs without the Suspense swap, which would also put the content inside `<main>` for non-JS crawlers. That change is untested against Next 16 Cache Components.

### 2. MEDIUM: hero entrance animations start at opacity 0
- **Evidence:** the hero H1 and intro fade or slide in (`app/globals.css:41-48`, `components/blocks/HeroBlocks.tsx:52-54`, `components/blocks/DetailHero.tsx:27,61`, `app/get-a-quote/page.tsx` hero). Lighthouse shows element render delay as a large LCP part. The LCP element it picked was often not the hero (the footer "Get in touch" heading on 3 runs, header "NXTGEN" text on home desktop).
- **Impact:** content appears later than it could, and lab LCP numbers for these pages understate or misattribute the real hero paint.
- **Fix:** do not animate the H1, intro or hero image from `opacity: 0`. Show them immediately, or animate `transform` only. Keep the scroll reveals below the fold (`RevealObserver.tsx` already skips on-screen elements).

### 3. MEDIUM: slow HTML responses on some loads
- **Evidence:** Lighthouse root document 1.2-4.2 s on several runs; repeat requests are 0.4-0.7 s. Responses alternate between `x-vercel-cache: STALE` and `HIT`. `lib/cms/queries.ts:14` sets `cacheLife("minutes")` for all content.
- **Likely cause (not proven):** the short cache lifetime means a quiet site often has to regenerate from Supabase, on top of the distance to the test location.
- **Fix:** the CMS already calls `/api/revalidate` on publish, so use `cacheLife("days")` (or `"max"`) in `queries.ts:14`. Confirm revalidation works in production first. Verify TTFB from a UK location.

### 4. LOW: large HTML, mostly inline data and SVG
- **Evidence:** home is 375 KB raw but about 51 KB compressed: 197 KB inline scripts (React flight data), 79 KB inline SVG. Area pages 176 KB raw, about 25 KB compressed. DOM is about 1,450-1,575 elements on home, 530-640 elsewhere.
- **Fix:** move the decorative skyline and scene SVGs to static files where they are not animated, and trim the CMS data passed to client providers (`SiteProvider`). Low priority: it is not causing a measured failure.

### 5. LOW: continuous decorative animation
- **Evidence:** home runs drifting clouds, about 12 SVG "blow" and "float" animations and a ping on the chat button. At 4x CPU the idle main thread was busy about 1.2 s in every 5 s (0.4-0.75 s on other pages).
- **Fix:** pause SVG animations when off-screen (`components/illustrations/Scenes.tsx:70,120,203`) and drop `animate-ping` on the chat button (`components/interactive/ChatWidget.tsx`) after a few cycles. This should help INP on low-end phones.

### 6. LOW: unused JavaScript
- **Evidence:** Lighthouse estimates 105-136 KiB unused on non-home and desktop runs (one chunk of 111 KB is almost wholly unused on load, probably prefetched) and 14 KiB of legacy polyfills. TBT is low (0-160 ms).
- **Fix:** run a bundle analysis before changing anything. No urgent action.

## Corrections to the brief
- The lazy image on home and `/our-work` is a gallery card, not a hero. It uses `next/image` with `fill` inside a sized box (`components/projects/ProjectGallery.tsx:77-85`), so missing width and height causes no shift. On a 412px viewport it is below the fold (y about 1,200 on `/our-work`, 12,600 on home), so lazy loading is right there. Desktop position was not checked. If it is above the fold on desktop, pass `priority` to the first card on `/our-work` only.
- Images are not a measured bottleneck: Lighthouse flagged no image delivery problem on the four tested pages.
- The 0.8-6 s full download times were not reproduced: curl totals were 0.47-0.95 s.

## After launch
Set up a PageSpeed API key and Search Console, and check CrUX once there is enough traffic. INP can only be confirmed with field data.
