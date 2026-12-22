# Technical SEO: nxtgenairconltd.com (2026-12-22)

**Score: 68/100** (readiness once the deliberate robots.txt block is lifted; while it is on, organic visibility is effectively nil).

Basis: saved corpus of 26 sitemap URLs plus a few live status checks. No field data (no GA4, Search Console or CrUX credentials). The score is a judgement, not a formula. Streaming makes page_checks.py report 8 words / thin-content on slug pages; that artifact is discounted.

| Category | Status |
|---|---|
| Crawlability | Fail (deliberate robots.txt block) |
| Indexability | Partial |
| Security | Pass (CSP missing) |
| URL structure and redirects | Pass |
| Mobile | Pass (source inspection only) |
| Core Web Vitals | Not measured; minor source risks |
| Structured data | Fail (placeholder data) |
| JavaScript rendering | Partial (18 pages streamed hidden) |
| IndexNow | Not implemented |

## Findings

### 1. [High] Whole site is blocked in robots.txt while every page says index, follow (launch blocker, deliberate)

Live robots.txt is 'User-Agent: * / Disallow: /' (NXTGEN_ALLOW_INDEXING=false, platform/apps/website/src/app/robots.ts:7). All 26 pages send meta robots 'index, follow, max-image-preview:large' (platform/apps/website/src/lib/cms/metadata.ts:47). Crawlers cannot fetch pages, so the meta tag is never read; a linked URL can still be indexed URL-only. Deliberate before launch, but nothing ranks while it stays. robots.ts also defaults to indexable when the variable is unset.

- Fix: At launch, once the placeholder data is replaced: set NXTGEN_ALLOW_INDEXING=true for Production on Vercel and redeploy (robots.txt is prerendered). Do not add noindex while Disallow is on if the aim is removal from the index. Optionally key indexability on VERCEL_ENV==='production' so an unset variable cannot open a non-production deployment.
- Effort: Low | Surface: Vercel env; platform/apps/website/src/app/robots.ts
- Verify: curl -s https://nxtgenairconltd.com/robots.txt shows 'Allow: /' and 'Disallow: /api/'

### 2. [High] Placeholder business data in HVACBusiness JSON-LD on every page

Raw JSON-LD carries streetAddress 'Unit 1, Example Business Park', postalCode 'NG1 1AA', geo 52.9548,-1.1581, sameAs 'https://g.page/' and 'https://facebook.com/', placeholder opening hours and unverified foundingDate 2012. The footer also links to https://facebook.com/ on all 26 pages. Publishing this once crawling opens would state false facts about the business.

- Fix: Hub -> Site settings: turn on hide-street (service-area business), empty the placeholder social links, confirm or clear hours and founding year. Code: platform/apps/website/src/app/layout.tsx:55 already drops streetAddress when hideStreet, but :58 still emits postalCode and :61 geo; gate both on !site.hideStreet. TO CONFIRM: hours, founding year, F-Gas status, Google Business Profile.
- Effort: Low | Surface: Hub -> Site settings; platform/apps/website/src/app/layout.tsx:55-69
- Verify: No 'Example Business Park', 'NG1 1AA', 'g.page/"' or bare facebook.com/ in any page source

### 3. [High] Meta descriptions claim F-Gas certification that is unconfirmed

The homepage description starts 'F-Gas certified...', and the default area description says 'local F-Gas certified engineers' (platform/apps/website/src/app/areas/[slug]/page.tsx generateMetadata). The homepage FAQ JSON-LD also states all engineers hold F-Gas certification.

- Fix: TO CONFIRM certification (Q-13) before launch. If confirmed, no change; if not, remove from Hub -> Site settings description, FAQs and the area description template.
- Effort: Low | Surface: Hub -> Site settings / FAQs; platform/apps/website/src/app/areas/[slug]/page.tsx
- Verify: Claim is either evidenced by a certificate number or absent from all page sources

### 4. [Medium] Unknown URLs under one-segment and slug routes return HTTP 200 (soft 404)

Observed 200 with not-found UI and noindex for /does-not-exist-xyz, /services/does-not-exist-xyz, /areas/..., /blog/..., /our-work/..., /Services, /privacy-policy, /llms.txt, /favicon.ico and /indexnow.txt (about 130 KB each). Only multi-segment paths such as /a/b/c return 404. The pages' notFound() runs after the static shell has been sent with 200; the code comments saying 'real 404 status for crawlers' (e.g. platform/apps/website/src/app/areas/[slug]/page.tsx:25) did not hold in this test (default curl user agent; bot user agents not tested). noindex limits the harm, but removed or mistyped URLs waste crawl and show as soft 404 in Search Console.

- Fix: Next 16 docs (streaming.md, 'The HTTP contract') say that with Cache Components a request-time 404 must come from Proxy. In platform/apps/website/src/proxy.ts:29-38, after redirect rules, check the pathname against the CMS sitemap list (cached like the redirect rules, plus noindex pages and built-in routes) and rewrite unknown paths to an unmatched multi-segment path or return a 404 response. Fail open if the API is down. The matcher (:40) skips paths with a file extension, so those need their own check.
- Effort: Medium | Surface: platform/apps/website/src/proxy.ts
- Verify: curl -s -o /dev/null -w '%{http_code}' https://nxtgenairconltd.com/areas/xyz prints 404; all 26 real URLs still 200

### 5. [Medium] Sitemap lastmod for services and areas is the generation time, not the edit time

All 17 service and area URLs share lastmod 2026-12-22T02:29:29.142Z. platform/apps/backend/src/application/content/public-cms.queries.ts:111 sets now = new Date() and lines 120 and 122 assign it. Google ignores lastmod that is not consistently accurate. Those two lines also skip the noindex filter applied to pages and posts.

- Fix: Return each service's and area's updated_at as lastModified, or omit it. Filter seo.noindex for services, areas and projects as for pages. changefreq and priority can be dropped from platform/apps/website/src/app/sitemap.ts (Google ignores them).
- Effort: Low | Surface: platform/apps/backend/src/application/content/public-cms.queries.ts:111-127
- Verify: Two sitemap fetches after a revalidation show unchanged lastmod for unedited areas

### 6. [Medium] Empty /blog is in the sitemap, indexable and linked from every page

/blog has 0 posts, about 83 words outside header, footer and nav, and is listed in the sitemap with 'weekly'. It has 26 of 26 pages linking to it.

- Fix: Until the first article is published: Hub -> Website -> Pages -> Blog -> SEO -> noindex (removes it from the sitemap automatically, public-cms.queries.ts:114) and ideally hide the nav link. Reverse both when posts exist. The other 25 sitemap URLs belong there, subject to coverage confirmation for Derby, Long Eaton and Grantham.
- Effort: Low | Surface: Hub -> Website -> Pages / Navigation
- Verify: /blog absent from sitemap.xml and has meta robots noindex while empty

### 7. [Medium] Slug pages ship their main content in a hidden streamed block

On 18 pages (12 areas, 5 services, 1 case study) <main> in the raw HTML holds only a skeleton; H1, copy and page JSON-LD sit in <div hidden id="S:n"> near the end of <body> and an inline script swaps it in. Title, description and canonical are correctly in <head>. Googlebot renders JavaScript and the text is present in the HTML (about 425-450 words on area pages), so this is not missing content; non-JS crawlers and text extractors that honour 'hidden' or read only <main> see an empty page (page_checks.py reports 8 words). Visitors without JS see only the skeleton. Possible small LCP delay.

- Fix: For known slugs, render without the outer <Suspense fallback={<PageFallback/>}> (services/[slug]/page.tsx:51, areas/[slug]/page.tsx:41, our-work/[slug]/page.tsx:43). Cache Components may then require generateStaticParams-only handling or 'export const instant = false'; check the bundled Next docs and confirm on a preview build. Pair with the Proxy 404 fix.
- Effort: Medium | Surface: platform/apps/website/src/app/{services,areas,our-work}/[slug]/page.tsx
- Verify: curl an area page: <h1> appears inside <main> and before any <div hidden id="S:

### 8. [Medium] Thirteen area pages: 12 share a near-identical template

Across the 12 /areas/<town> pages only 22-30% of 5-word sequences outside header/footer/nav are unique to a page, and the closest pairs overlap 0.56-0.64 (Jaccard). The same services cards and FAQ repeat. Risk of being treated as doorway or low-value pages, especially for unconfirmed towns. (/areas is the 13th, the hub.)

- Fix: Hub -> Service areas: add locally specific intro, completed jobs, property types and area FAQs to each; noindex or unpublish any town not actually served. TO CONFIRM: Derby, Long Eaton, Grantham coverage.
- Effort: High | Surface: Hub -> Service areas
- Verify: Each area page has clearly distinct body copy; unconfirmed towns removed

### 9. [Medium] Privacy Policy and Cookie Policy links point to /contact; no policy page exists

Footer anchors 'Privacy Policy' and 'Cookie Policy' have href=/contact on all pages; /privacy-policy and /privacy are not-found pages. The site collects personal data through the contact and quote forms. This is a trust and UK GDPR issue more than a ranking factor.

- Fix: Hub -> Website -> Pages: create /privacy-policy (and cookie information, which GA4 will need), then point the footer links to it (Hub -> footer/navigation).
- Effort: Medium | Surface: Hub -> Website -> Pages, footer
- Verify: Footer links resolve to real policy pages

### 10. [Low] 24 pages have no og:image

page_checks.py: missing-og-image on 24 of 26 pages. The homepage inherits app/opengraph-image.tsx; other pages set their own openGraph object without images (platform/apps/website/src/lib/cms/metadata.ts:29 and :34), which replaces it.

- Fix: At metadata.ts:29 fall back to `${site.url}/opengraph-image` (1200x630), or set Hub -> Site settings -> default share image; use CMS photos for services, areas and case studies.
- Effort: Low | Surface: platform/apps/website/src/lib/cms/metadata.ts:29
- Verify: Every page source has meta property=og:image

### 11. [Low] Eight titles exceed 60 characters

title-too-long on 8 pages (e.g. /areas is 74: 'Areas Covered — Air Conditioning Nottinghamshire | NXTGEN Air Conditioning'). The brand suffix from fullTitle() takes about 26 characters. Display heuristic only.

- Fix: Hub SEO title fields: shorten, or shorten the title template suffix to '| NXTGEN'.
- Effort: Low | Surface: Hub -> Site settings / page SEO
- Verify: page_checks.py reports no title-too-long

### 12. [Low] Three areas get far fewer internal links; case study nearly orphaned

Derby, Grantham and Southwell are linked from 6 of 26 pages against 17 for most areas, because areas/[slug]/page.tsx:52 takes the first 8 other areas. /our-work/loft-bedroom-air-conditioning is linked from 2 pages.

- Fix: Rotate or choose 'nearby' by geography instead of slice(0, 8) at platform/apps/website/src/app/areas/[slug]/page.tsx:52; link the case study from the installation, domestic and West Bridgford pages (location as recorded in its markup, spelled 'West BridgeFord' there; fix the spelling in Hub -> Our work).
- Effort: Low | Surface: platform/apps/website/src/app/areas/[slug]/page.tsx:52
- Verify: Each area has a similar inlink count; case study has 4+

### 13. [Low] Hero headings start at opacity 0 (CSS fade-up)

Homepage and quote-page H1 use animate-fade-up (globals.css:41,50: opacity 0 to 1 over 0.7s, plus 100ms delay on the home H1). This can delay the LCP paint. Lab/field LCP was not measured. Scroll-reveal (RevealObserver.tsx) is safe: it skips on-screen elements and respects reduced motion.

- Fix: Animate transform only on the H1 and hero copy, or remove the animation above the fold.
- Effort: Low | Surface: platform/apps/website/src/app/globals.css and hero components
- Verify: PageSpeed Insights mobile: LCP element has no opacity animation and LCP <= 2.5s

### 14. [Low] Homepage HTML is large (375 KB uncompressed)

375,363 bytes uncompressed (39 KB Brotli, 49 KB gzip): about 199 KB inline scripts (largely the RSC payload) and 79 KB inline SVG; <body> has 94 direct children. /areas and /services are about 250 KB. Compressed transfer is fine; cost is parse time on low-end phones. INP and CLS were not measured (no field data).

- Fix: Move repeated inline SVG to static files or a sprite and keep large data out of client component props. Re-test with PageSpeed Insights after launch.
- Effort: Medium | Surface: platform/apps/website/src/components
- Verify: Homepage HTML under about 200 KB; PSI mobile performance 90+

### 15. [Low] Duplicate homepage at /home

/home returns 200 with the homepage (570 KB response, canonical https://nxtgenairconltd.com, index, follow). Not in the sitemap or linked.

- Fix: Hub -> Website -> Redirects: /home -> / (301), handled by proxy.ts.
- Effort: Low | Surface: Hub -> Redirects
- Verify: curl -I /home returns 301 to /

### 16. [Low] No favicon.ico; request returns an HTML not-found page with 200

Only /icon.svg is declared. /favicon.ico returns 200 text/html (130 KB), and clients that request it by default get no icon.

- Fix: Add platform/apps/website/src/app/favicon.ico (48x48 multiple).
- Effort: Low | Surface: platform/apps/website/src/app/
- Verify: /favicon.ico returns 200 image/x-icon

### 17. [Low] No Content-Security-Policy

transport_check.py: csp-missing. next.config.ts defers CSP until a nonce setup exists. No direct ranking effect.

- Fix: Start with Content-Security-Policy-Report-Only allowing self, inline, Supabase media and GA4, then enforce.
- Effort: Medium | Surface: platform/apps/website/next.config.ts headers()
- Verify: Response has a CSP header and no console violations

### 18. [Info] Transport and redirects are sound

TLS 1.3, Let's Encrypt, 89 days left; HSTS max-age 2 years with includeSubDomains (no preload); nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy present. http->https and www->apex are 308; trailing slash 308s to the clean URL. http://www takes 2 hops (Vercel enforces HTTPS first). URLs are lowercase, hyphenated and shallow; canonicals are absolute and self-referencing on all 26; /get-a-quote?size=* canonicalises to /get-a-quote. lang=en-GB and viewport present on the pages; no hreflang needed.

- Fix: No action. Add HSTS preload only if every future subdomain will be HTTPS.
- Effort: Low | Surface: Vercel
- Verify: transport_check.py shows no new findings

### 19. [Info] Images: homepage and Our Work card flags

page_checks flags lazy first image and missing width/height on home and /our-work. These are next/image 'fill' images in a card with a sized container; on the homepage it sits well down the page. Likely not a real LCP or CLS problem (not measured in a browser). The srcset goes to 3840w for a 1179px source.

- Fix: No change to lazy loading unless PSI names this image as LCP. Optionally cap deviceSizes in next.config.ts.
- Effort: Low | Surface: next.config.ts
- Verify: PSI shows no CLS from these images

### 20. [Info] IndexNow not implemented

No IndexNow key or submission in the website source. Affects Bing, Yandex, Naver and others, not Google.

- Fix: After launch, host a key file in public/ and submit changed URLs from the existing /api/revalidate route. Nothing was submitted during this audit.
- Effort: Low | Surface: platform/apps/website/src/app/api/revalidate/route.ts
- Verify: Bing Webmaster Tools shows IndexNow submissions

## TO CONFIRM (do not publish as fact)

- F-Gas certification and accreditations
- Opening hours and founding year
- Coverage of Derby, Long Eaton, Grantham
- Google Business Profile and real social URLs
