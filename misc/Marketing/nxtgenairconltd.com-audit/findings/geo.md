# GEO / AI search readiness: https://nxtgenairconltd.com

Tested 2026-12-22. Recheck 2027-01-21 (same 6 queries). Corpus: 26 saved sitemap pages, plus live checks of llms.txt, Companies House and Instagram.

## Score: 32/100 (heuristic checklist, not a citation forecast)

| Dimension | Weight | Score | Why |
|---|---|---|---|
| Citability | 25% | 35 | Clear prices and process, but 27-45 unique words per area page; several claims unverified |
| Structural readability | 20% | 60 | Clean H1/H2/H3 and lists; FAQ answers mostly missing from the HTML |
| Multi-modal | 15% | 15 | One case-study image; no video |
| Authority and brand | 20% | 20 | No third-party reviews found; on-site claims conflict with the public register |
| Technical accessibility | 20% | 25 | All crawlers blocked (deliberate, pre-launch); body outside `<main>`; soft 404s |

With indexing switched on and nothing else changed, technical would be about 70 and the total about 41.

## Critical: claims AI systems could repeat as fact
Companies House shows **NXTGEN AIR CONDITIONING LIMITED, no. 16480819, active, incorporated 28 May 2025**, SIC 43220, registered office 1st Floor, 49 High Street, Hucknall NG15 7AW, one director: Christopher John Dawson.
https://find-and-update.company-information.service.gov.uk/company/16480819

The site states:
- "since 2012" (/about meta description) and `foundingDate: "2012"` (JSON-LD, all pages)
- "12+ years", "1,500+ systems installed" (home, /about)
- "Rated 4.9 out of 5 by hundreds of happy homeowners and businesses" (home, /about), with no reviews on the site and none found off-site
- "F-Gas, REFCOM and NICEIC accredited" (home, /about)

The incorporation date does not disprove earlier trading (a sole trader may have incorporated later), but nothing seen supports these claims. The 4.9/"hundreds" line should be removed now unless a source can be shown (publishing unsubstantiated reviews is also a UK consumer-law risk under the DMCC Act 2024). The rest need confirmation before indexing is enabled.

**TO CONFIRM with owner:** that 16480819 is his company (the project calls the owner Ian; the only listed director has a different name); trading start date; install count; review source; F-Gas, REFCOM, NICEIC registrations (check each public register); family business; hours; Derby / Long Eaton / Grantham coverage.

Also placeholder: the "Unit 1, Example Business Park, NG1 1AA" address (visible and in JSON-LD), `sameAs` entries `https://g.page/` and `https://facebook.com/`, four "Team member" cards on /about. Typo "West BridgeFord" (home, case study).

## AI crawler access
Current `robots.txt`: `User-Agent: * / Disallow: /`, so every bot below is blocked. This is deliberate (`NXTGEN_ALLOW_INDEXING=false`).

| Token | Governs | Now | At launch |
|---|---|---|---|
| Googlebot | Google Search, AI Overviews, AI Mode | Blocked | Allow |
| Bingbot | Bing and Copilot | Blocked | Allow |
| OAI-SearchBot | ChatGPT Search | Blocked | Allow |
| Claude-SearchBot | Claude search | Blocked | Allow |
| PerplexityBot | Perplexity | Blocked | Allow |
| Applebot | Siri, Spotlight, Safari | Blocked | Allow |
| GPTBot, ClaudeBot | Model training | Blocked | Owner's choice |
| Google-Extended | Gemini/Vertex training and grounding | Blocked | Owner's choice |
| Applebot-Extended, CCBot, cohere-ai | Training / dataset | Blocked | Owner's choice |

At launch, no `robots.ts` change is needed: set `NXTGEN_ALLOW_INDEXING` to something other than `false` on Vercel production and redeploy. The existing rule (`/` allowed, `/api/` disallowed) admits all of the above. For a local trade business, allowing training bots too is reasonable, but it is a business choice. If named user-agent groups are ever added, repeat `Disallow: /api/` in each. Keep previews set to `false`: the code treats an unset variable as indexable (`app/robots.ts:7`).

Meta robots says `index, follow` while robots.txt disallows: a mixed signal that resolves at launch. A disallow does not guarantee a URL is never listed.

## llms.txt and RSL
- `/llms.txt`: **missing**. It returns HTTP 200 with the HTML not-found page (noindex), not a text file. Optional; Google Search ignores it. Do not treat it as a priority.
- RSL 1.0: none (no `rel="license"`; `/license.xml` also answers 200, not a licence file). Optional.
- **Soft 404:** unknown paths such as `/zzz-not-a-page-123` return 200 with noindex and a 404 body. Low impact for search because of the noindex, but non-Google fetchers may read them as real pages.

## Rendering and readability
1. **High: FAQ answers are absent from the page text.** Only the first (open) answer is in the HTML and in the rendered DOM; closed Radix accordion panels are not mounted. On /areas/mansfield, "around 25 miles" and "2-5 working days" exist only in JSON-LD/script data. This affects home and the area pages' FAQs, which hold the most quotable facts on the site. Fix: at `components/blocks/DataBlocks.tsx:228` add `forceMount` to `AccordionContent` and hide closed panels with `data-[state=closed]:hidden` (or use native `<details>`). This is a normal user-openable accordion, not hidden text. Note `ui/accordion.tsx:65` passes only its own className to the primitive, so the hidden class must be applied there.
2. **Medium: streamed body.** On service, area and case-study pages the content is in `<div hidden id="S:1">` and swapped in by script; `<main>` holds a skeleton. The text is in the response, so this is not invisible to non-JS crawlers, but extractors that drop hidden elements or read only `<main>` may miss it. `generateStaticParams` already exists (`app/areas/[slug]/page.tsx:18`), so likely cause is React outlining the `<Suspense>` boundary (`page.tsx:41`, `services/[slug]/page.tsx:51`); not verified. Test removing the boundary on a preview and confirm the build still passes under Cache Components.

## Passage-level citability
Unique wording per area page (not shared with any other area page):

Unique words, of about 225-250 per page: Nottingham 45, West Bridgford 40, Long Eaton 38, Hucknall 36, Arnold 35, Grantham 35, Carlton 31, Derby 31, Southwell 31, Beeston 29, Mansfield 28, Newark 27.

(Counts include postcodes and badge labels.) Service pages have roughly one descriptive paragraph of 25-45 words.

- Good: self-contained price facts ("from £1,600", annual service £95, diagnostic £89), one-day install, 2-5 day survey lead time. Confirm prices are current.
- Weak: most opening lines do not name the business, service and town together; headings are labels ("Why choose us", "Prices"), not buyer questions; area pages have no local job, photo or customer detail; the "30 minutes" / "10 minutes" badges do not say what they measure.
- The case study has no system model, room size, problem, duration or price; "What we fitted: Samsung" only.

Fixes (Hub, confirmed facts only):
- Content -> Services: 2-3 short sections per service under question headings (What does a service include? How much does installation cost in Nottingham? How long does it take?), each answering in its first sentence.
- Content -> Service areas: a real local job or property detail per town. Publish fewer, stronger pages; consider noindex for towns not yet confirmed.
- Our work: expand each job (town, room, model, duration, problem solved, photos). No invented quotes.
- A passage of 130-170 words is a third-party heuristic, not a Google requirement; do not pad.

## Search & Entity Grounding Check (WebSearch Proxy)
This is not a live assistant snapshot. The tool is US-only, and results vary by model, session and location. With crawlers blocked, absence is expected; treat this as the baseline. No DataForSEO data was supplied, so there are no platform scores.

| # | Query | Type | appeared | domain_cited | Sources cited | factual_errors |
|---|---|---|---|---|---|---|
| 1 | NXTGEN Air Conditioning | Brand | No | No | carrier.com, serdp-estcp.mil, bbb.org, vimeo.com, rheem.com, hashnode.com/@nexgenair, lennox.com, buildzoom.com, daikin.co.uk (NextGen), others | Brand resolved to unrelated US "NexGen" firms and products |
| 2 | nxtgenairconltd | Brand | No | No | company-information.service.gov.uk (NEXTGEN/NEW GEN AVIATION), aviationdepth.com, theflyingengineer.com, en.wikipedia.org, crunchbase.com, ch-aviation.com, iata.org | Treated as a typo; aviation companies returned |
| 3 | air conditioning installers Nottingham | Category | No | No | bark.com, checkatrade.com (several), designingbuildings.co.uk, emc-dnl.co.uk, directory.grimsbytelegraph.co.uk, houzz.co.uk, yell.com, taskrabbit.co.uk, greencooling.co.uk, trustatrader.com | None about NXTGEN |
| 4 | air conditioning Mansfield | Category | No | No | angi.com, trane.com, thisoldhouse.com, homeadvisor.com, homestars.com, lennox.com, bookabuilderuk.com (UK), others, mostly US | None about NXTGEN |
| 5 | how much does it cost to install air conditioning in a loft bedroom Nottingham | Use-case | No | No | home-quote-ai-40.lovable.app, heatable.co.uk, myjobquote.co.uk, bestbuilders.co.uk, coolsafeaircon.vercel.app, bark.com, checkatrade.com, idealhome.co.uk, iheat.co.uk, britishgas.co.uk | None about NXTGEN |
| 6 | air conditioning repair and servicing near Nottingham not cooling | Use-case | No | No | checkatrade.com, endole.co.uk, directory.grimsbytelegraph.co.uk, quotebank.co.uk, airtasker.com, heatable.co.uk, construction.co.uk, houzz.co.uk, clickmechanic.com, yell.com | None about NXTGEN |

Result: appeared 0/6, domain cited 0/6. Two extra entity lookups (not part of the six): the quoted legal name found the Companies House and 192.com records; a name/phone query found no NXTGEN review or directory profile.

Opportunity: loft-bedroom cost results are weak and generic, and the site has a loft-bedroom case study. A factual loft-bedroom cost page or section is a sensible target; no ranking is promised.

## Off-Site Entity Consistency Matrix

| Platform | URL | Links to site | Name match | Facts status | Notes |
|---|---|---|---|---|---|
| Companies House | /company/16480819 | n/a | NXTGEN AIR CONDITIONING LIMITED (matches "Ltd") | Conflicts with "since 2012" | Ownership to confirm |
| Instagram | instagram.com/nxtgenairconltd/ | None seen | "NXT Gen Air Conditioning LTD" (spacing differs) | Services and "Nottingham and surrounding areas" consistent | 26 followers, 9 following; in `sameAs` |
| 192.com | 192.com listing, NG15 7AW | Unknown | NXTGEN Air Conditioning Limited | Categorised under Plumbers (search title) | Page returned 403; only the title was seen |
| Google Business Profile | not found | Unknown | Unknown | Unknown | `sameAs` is the bare `https://g.page/`. Not verifiable by web search; ask the owner |
| Facebook | not found | Unknown | Unknown | Placeholder link | Bare `https://facebook.com/` |
| Checkatrade, TrustATrader, Yell, Trustpilot, Bark | none found for NXTGEN | - | - | - | Not surfaced in search; not proof of absence |
| LinkedIn, YouTube, X, Wikidata, Wikipedia | none surfaced | - | - | - | Not individually searched |

**Name variants:** "NXTGEN Air Conditioning" (site, schema), "NXT GEN AIR CONDITIONING" (header), "NXT Gen Air Conditioning LTD" (Instagram), "NXTGEN AIR CONDITIONING LIMITED" (register). Use "NXTGEN Air Conditioning" everywhere and "NXTGEN Air Conditioning Ltd" as the legal name.
**Confusable entities:** NEXTGEN AIR CONDITIONING SERVICES LIMITED (07175564, Leicester) and many US "NexGen" HVAC firms. Consistent name, town and phone everywhere is the remedy.

**fact_contradictions:** 2012 founding vs 2025 incorporation (unresolved); 4.9 from "hundreds" vs no reviews found; placeholder address vs service-area business.

**Legal disclosure:** a UK limited company's website must show registered name, number, registered office and place of registration. The footer shows the name only. Add after ownership is confirmed. The registered office appears to be a shared address (other companies are registered at the postcode), so do not use it as a schema street address or Business Profile location.

## Platform readiness (qualitative, no measured scores)
- **Google AI Overviews / AI Mode:** not ready (blocked). Depends on normal indexing, then Business Profile and reviews for local results.
- **ChatGPT Search:** not ready (OAI-SearchBot blocked).
- **Perplexity:** not ready (PerplexityBot blocked).
- **Bing Copilot:** not ready (Bingbot blocked). After launch use Bing Webmaster Tools and Bing Places.

## Top 5 changes

| # | Change | Surface | Effort |
|---|---|---|---|
| 1 | Remove or substantiate the review, history, install-count and accreditation claims; replace placeholder address and links | Codebase/CMS | 1-2 h after owner answers |
| 2 | Launch indexing once 1 is done (env var, redeploy), then submit sitemap in Search Console and Bing Webmaster Tools | Codebase/CMS + Accounts | 1 h |
| 3 | Google Business Profile (service-area, address hidden), Bing Places, Checkatrade or TrustATrader, real review requests; add site link to Instagram | Off-Site Accounts | 3-4 h plus verification wait |
| 4 | Put FAQ answers in the HTML; test fixing the streamed body | Codebase | 1-3 h |
| 5 | Deepen service, area and case-study copy with confirmed local detail | Codebase/CMS | 1-2 days plus owner input |

Longer term: short install videos on YouTube (third-party studies link YouTube mentions with AI citations; correlation only).

No hidden AI-directed instructions were observed in the page text or JSON-LD reviewed.
