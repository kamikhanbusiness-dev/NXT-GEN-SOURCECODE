# Action plan: nxtgenairconltd.com

Audit 22 Dec 2026 · Health 45/100 · Builds on `platform/docs/SEO-STRATEGY.md` (Phase 0 there = Quick Wins here)

**Rule for the whole plan:** switch indexing on only after Q1–Q4 are live. Otherwise Google's first crawl records the fake claims and address.

## Quick wins (days 1–7)

| # | Task | Priority | Surface | Effort | Unblocks / depends on | Verify / falsify | Leading indicator |
|---|---|---|---|---|---|---|---|
| Q1 | Remove unsupported claims: 4.9 rating, 1,500+, 12+ years / since 2012, REFCOM / NICEIC / F-Gas, insured, warranty, family business (`fixes/05` §A). Also the seeds in `site.ts:44-49` and `cms-snapshot.json` | Critical | Codebase/CMS | Low | Unblocks Q7; needs nothing | `curl -s / \| grep -c "4.9 out of 5\|1,500\|REFCOM"` = 0 | 0 matches on all 26 pages |
| Q2 | Placeholder data: SAB mode (hideStreet), drop fake address, fix "0115 000 0000", remove empty Google/Facebook links, real hours once Ian sends them | Critical | Codebase/CMS | Low | Unblocks Q4, Q7, S1 | No "Example Business Park" or "0115 000 0000" anywhere | Same NAP on site and GBP |
| Q3 | Privacy and cookie policy pages; point footer and form consent links at them | High | Codebase/CMS | Medium | Needed before GA4 consent | `/privacy-policy` returns 200 with real text | |
| Q4 | Deploy `fixes/01` HVACBusiness JSON-LD; make `postalCode`/`geo` conditional (`layout.tsx:58,61`) | High | Codebase/CMS | Low | Depends on Q2 | Rich Results Test on `/`: no placeholder values | |
| Q5 | Paste 26 titles/descriptions (`fixes/04`) into the Hub; fix the "West BridgeFord" typo | High | Codebase/CMS | Low | | page_checks: no title-too-long | CTR in GSC after launch |
| Q6 | Quick code fixes: `PageFallback.tsx:4` min-h-screen (CLS 0.30); mobile-menu `text-white` (`Header.tsx:388`); header phone clipping (`Header.tsx:182`); remove `/#reviews` link; `/blog` noindex until the first post | High | Codebase/CMS | Low | | CLS < 0.1 on /services/installation and /areas/mansfield | |
| Q7 | **Launch:** `NXTGEN_ALLOW_INDEXING=true` → redeploy; Search Console (DNS TXT) + Bing import; submit sitemap; request indexing for home, 5 services, 4 top areas | Critical | Hosting/DNS | Low | Depends on Q1, Q2, Q4 | robots.txt `Allow: /`; GSC shows the sitemap read with 26 URLs | GSC indexed pages (target 20+ by day 30) |
| Q8 | Ask Ian the TO CONFIRM list (`fixes/README.md`) in one message | High | Off-Site Accounts | Low | Unblocks S1, S3, the footer company details | Answers recorded in client-brain | |

## Strategic investments (weeks 2–8)

| # | Task | Priority | Surface | Effort | Unblocks / depends on | Verify / falsify | Leading indicator |
|---|---|---|---|---|---|---|---|
| S1 | Google Business Profile (SAB, "Air conditioning contractor", not "heat pump supplier"); link from site and Instagram; start asking every customer for a review | Critical | Off-Site Accounts | Medium | Depends on Q2 and Q8 | GBP verified; site `sameAs` includes it | Reviews count (target 5 by day 30, 15 by day 90); GBP calls |
| S2 | Streaming / soft-404 fixes: content inside `<main>` for known slugs; 404 for unknown slugs; FAQ `forceMount` | High | Codebase/CMS | Medium | Fixes the CLS cause properly | Raw HTML of /areas/mansfield has the H1 in `<main>`; `/areas/xyz` returns 404 | |
| S3 | Real proof: Ian's name and photo on /about, 10+ job photos, 3–5 case studies with town + system | High | Codebase/CMS | Medium | Depends on Q8; feeds S4/S5 | About names the owner; 10+ photos sitewide | Time on page; quote starts |
| S4 | Rewrite 5 service pages (600–900 words: process, brands, prices, photo, FAQ); repairs/servicing CTAs → callback form | High | Codebase/CMS | High | Depends on S3 | Each service page ≥ 600 words of main content | Impressions per service URL in GSC |
| S5 | Local proof on area pages, starting with Mansfield, West Bridgford, Nottingham, Beeston: a local job, postcodes, travel time; ≥ 60% unique text | High | Codebase/CMS | High | Depends on S3 | Shingle uniqueness ≥ 60% | Area-page impressions for "air conditioning <town>" |
| S6 | Cost-guide pillar `/blog/air-conditioning-cost-nottingham`, then 2 posts (planning permission, servicing interval) | High | Codebase/CMS | Medium | Remove /blog noindex when live | Post indexed | Impressions for "air conditioning cost" |
| S7 | Citations (Yell, Checkatrade/TrustATrader, Bing Places, Apple, Cylex fix, 192.com, Nextdoor, REFCOM register once confirmed) | Medium | Off-Site Accounts | Medium | Depends on Q2 and S1 | Same NAP on each | Brand queries grounded (recheck) |
| S8 | Company name, number and registered office in footer (after Ian confirms Companies House 16480819) | Medium | Codebase/CMS | Low | Depends on Q8 | Footer shows them | |
| S9 | GA4 + key events (phone_click, whatsapp_click, quote_submitted, contact_submitted); link to GSC | Medium | Codebase/CMS | Medium | Depends on Q3 (consent) | Events fire in DebugView | Leads per week |
| S10 | Polish: hero not from opacity 0; longer `cacheLife`; og:image on every page; tablet hero buttons; chat button overlap; optional llms.txt | Low | Codebase/CMS | Low | | Lighthouse mobile LCP < 2.5 s on all 4 pages | |

## 30-day recheck: 21 Jan 2027

1. Re-run the 6 grounding queries ("NXTGEN Air Conditioning", "nxtgenairconltd", "air conditioning installers Nottingham", "air conditioning Mansfield", and the two others in `findings/geo.md`). Success: the brand query returns the site or GBP.
2. Search Console: indexed pages ≥ 20 of 26; no "Crawled – not indexed" on service pages; sitemap read OK.
3. Rich Results Test on `/`, `/services/installation`, `/areas/mansfield`: no errors and no placeholder values.
4. `curl` checks from `fixes/README.md`: robots allows `/`; no placeholder strings; `/areas/xyz` returns 404.
5. CLS < 0.1 on service and area pages (Lighthouse); CrUX/PSI field data if available.
6. GBP verified with ≥ 5 reviews; NAP identical on site, GBP and citations.

Re-run `/seo audit nxtgenairconltd.com` after launch. With robots.txt open, the bundled crawler will work and a drift baseline can be captured (`/seo drift baseline`).
