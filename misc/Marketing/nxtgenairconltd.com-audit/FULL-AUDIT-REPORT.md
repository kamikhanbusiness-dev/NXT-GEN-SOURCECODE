# SEO audit: nxtgenairconltd.com

**Date:** 22 Dec 2026 · **Business:** NXTGEN Air Conditioning, a service-area HVAC business in Nottinghamshire · **Pages audited:** 26 (whole sitemap)

## 1. Verdict

**SEO Health Score: 45 / 100** (51 once indexing is switched on and nothing else changes).

The build is sound: the site is fast on most pages, secure, and has clean URLs, canonicals and structured data. But Google can't see it yet, and if indexing were switched on today, Google would index **claims the business can't back up** and **placeholder contact details**. The biggest lever is not code. It's swapping placeholder trust content for real facts and creating a Google Business Profile, then switching indexing on.

**Top 3 blockers**
1. **Invisible to search.** robots.txt is `Disallow: /` (deliberate pre-launch, `NXTGEN_ALLOW_INDEXING=false`).
2. **Unsupported trust claims.** The site says "Rated 4.9 out of 5 by hundreds", "1,500+ systems", "12+ years / since 2012" and "F-Gas, REFCOM and NICEIC accredited". But it has 0 reviews, accreditations are unconfirmed, and Companies House shows the company was incorporated on 28 May 2025. That's a UK consumer-law risk as well as an SEO one. (This is not legal advice.)
3. **Placeholder business data:** fake address "Unit 1, Example Business Park, NG1 1AA", dummy number "0115 000 0000" in the contact description, placeholder hours, empty Google/Facebook links. It's in the page text and the schema on all 26 pages.

## 2. Coverage and data limitations

| Item | Value |
|---|---|
| Pages audited | 26 of 26 sitemap URLs (fetched directly with the owner's OK: robots.txt blocks the crawler, which reached 0) |
| Rendering | Playwright render of home and an area page; full screenshots of 4 pages at 5 widths |
| Tools used | page_checks, render_page, transport_check, Lighthouse 13.8 (local lab), Playwright, WebSearch, Companies House register |
| Unavailable | Search Console, GA4, CrUX field data, PageSpeed API (rate-limited), DataForSEO, Bing Webmaster, Common Crawl backlinks (download limit) |
| Search location | WebSearch is US-located: UK map pack, People Also Ask and AI Overviews not observable; competitor positions not measured |
| Keyword metrics | Search volume, difficulty and positions are **unmeasured** (left blank, not estimated) |

## 3. Weighted score breakdown

| Category | Weight | Score | Points | Takeaway |
|---|---|---|---|---|
| Technical SEO | 22% | 40 | 8.8 | Sound build; blocked by robots.txt; soft 404s; content streamed outside `<main>`. 68 once indexing is on |
| Content Quality | 23% | 30 | 6.9 | Unsupported claims, placeholder team, thin service pages, templated area pages, 1 photo |
| On-Page SEO | 20% | 55 | 11.0 | Unique titles/H1s; 8 titles too long; short service descriptions |
| Schema | 10% | 52 | 5.2 | Valid and linked, but filled with placeholder business data |
| Performance (lab) | 10% | 74 | 7.4 | LCP fine; CLS 0.30 on service and area pages |
| AI Search Readiness | 10% | 32 | 3.2 | Blocked; brand found in 0/6 searches; agent usability good (Lighthouse Agentic 2/3) |
| Images | 5% | 55 | 2.8 | Alt text fine; almost no real photos |
| **Total** | | | **45.2** | |

Supplementary scores (not in the total): Local SEO 21/100 (free tier) · SXO page fit: home 50, installation 45, Mansfield 39, quote 41.


## 4. Keyword opportunities and questions

Source: WebSearch fallback. Volume, difficulty and position are unmeasured. Nothing ranks yet because the site is not indexed.

| Keyword | Intent | Difficulty (SERP-inferred) | Opportunity | Target | Action |
|---|---|---|---|---|---|
| air conditioning nottingham | Commercial | High | High | / | Keep homepage as the only target; add real proof |
| air conditioning installation nottingham | Transactional | High | High | /services/installation | Deepen page (about 200 words now) |
| home air conditioning nottingham | Commercial | Medium | High | /services/domestic | Add bedroom/loft/garden room sections and photos |
| bedroom air conditioning nottingham | Commercial | Low | High | new page: /blog/bedroom-air-conditioning | Section on domestic page, then blog spoke |
| garden room air conditioning / home office air con | Commercial | Low | Medium | new page: /blog/garden-room-air-conditioning | Blog spoke plus a case study |
| loft conversion air conditioning | Commercial | Low | Medium | /our-work/loft-bedroom-air-conditioning | Expand the existing case study (about 90 words) |
| commercial air conditioning nottingham | Commercial | High | Medium | /services/commercial | Add sectors, process, commercial job |
| server room cooling nottingham | Commercial | Medium | Low | /services/commercial | Section on commercial page only |
| air conditioning servicing nottingham | Transactional | Medium | High | /services/servicing | Add what is checked, price from hub, frequency FAQ |
| air conditioning repair nottingham | Transactional | Medium | High | /services/repairs | Add fault symptoms, response time (only if true) |
| air con not cooling | Informational | High | Low | new page: /blog/air-con-not-cooling | Blog spoke, link to repairs |
| how often should air conditioning be serviced | Informational | Medium | Medium | new page: /blog/how-often-service-air-conditioning | Blog spoke |
| air conditioning mansfield | Transactional | Medium | High | /areas/mansfield | Make page local: job, photo, villages, own FAQ |
| air conditioning west bridgford | Transactional | Low | High | /areas/west-bridgford | Link the real West Bridgford job from this page |
| air conditioning beeston | Transactional | Medium | Medium | /areas/beeston | Localise |
| air conditioning arnold / mapperley | Transactional | Low | Medium | /areas/arnold | Localise |
| air conditioning newark | Transactional | Low | Medium | /areas/newark | Localise |
| how much does air conditioning cost (nottingham) | Commercial | Medium | High | new page: /blog/air-conditioning-cost-nottingham | Pillar post with real price ranges |
| do I need planning permission for air conditioning | Informational | High | Medium | new page: /blog/air-conditioning-planning-permission | Blog spoke; correct the home FAQ |
| air conditioning running costs UK | Informational | High | Low | new page: /blog/air-conditioning-running-costs | Blog spoke |
| air to air heat pump grant / air con vs heat pump | Commercial | Medium | Medium | new page: /blog/air-con-vs-heat-pump | Blog spoke, only after MCS status is confirmed |
| air conditioning installers near me | Transactional | High | High | Google Business Profile | Google Business Profile and reviews, not a new page |

**Questions** (question-mining fallback; live PAA boxes not visible to the tool)

| Question | Stage | Answered on site? | Target |
|---|---|---|---|
| How much does air conditioning cost to install? | Consideration | partial (one FAQ with a from price) | /blog/air-conditioning-cost-nottingham |
| How much does air con cost to run? | Consideration | no | /blog/air-conditioning-running-costs |
| Do I need planning permission for air conditioning? | Consideration | partial; answer omits the cooling-only and MCS 020(a) conditions | /blog/air-conditioning-planning-permission |
| Is air conditioning being banned in UK homes? | Awareness | no | /blog/air-conditioning-planning-permission |
| Can air conditioning heat my home in winter? | Consideration | yes (home FAQ) | /blog/air-con-vs-heat-pump |
| Can I get a grant for an air-to-air heat pump? | Consideration | no | /blog/air-con-vs-heat-pump |
| What is the best air conditioning for a bedroom? | Consideration | no | /blog/bedroom-air-conditioning |
| Is air conditioning noisy? | Consideration | yes (home FAQ) | /blog/bedroom-air-conditioning |
| Why is my air con not cooling or blowing warm air? | Retention | no | /blog/air-con-not-cooling |
| How often should air conditioning be serviced? | Retention | no | /blog/how-often-service-air-conditioning |
| How long does installation take? | Decision | yes (home FAQ) | /services/installation |
| Are your engineers F-Gas certified? | Decision | claimed, unconfirmed (Q-13) | /about |

## 5. Competitor snapshot and content gaps

Selection: Firms surfacing in WebSearch results for Nottingham/Mansfield category queries whose own pages could be fetched; positions not measured.

Competitors: [Chill Air Conditioning (Mansfield)](https://www.chillairconditioning.co.uk/), [Not Just Cooling / AirCon Nottingham (Carlton)](https://airconnottingham-4phho.kinsta.page/), [Green Cooling (Nottingham landing page)](https://greencooling.co.uk/commercial-air-conditioning-installation-in-nottingham/)

| Dimension | NXTGEN | Chill Air Conditioning (Mansfield) | Not Just Cooling / AirCon Nottingham (Carlton) | Green Cooling (Nottingham landing page) |
|---|---|---|---|---|
| Landing pages | 5 service, 13 area, 1 case study, 0 posts | Pages per service, sector and town | Mainly one landing page seen; commercial and domestic | Commercial page plus 10 sector pages; no domestic page linked |
| Depth | Service pages about 150-200 words; area pages near-identical | Broad: heat pumps, ventilation, sectors | Moderate; maintenance plans | About 850 words and 8 FAQs on the commercial page |
| Proof | 1 job; on-site 4.9 rating and 1,500+ installs claims not evidenced | Google review quotes 2021-2024; 3 named job types | Client logos (national retail brands); no reviews on page seen | Accreditation badges; no reviews or case studies on the page |
| Accreditations shown | F-Gas, REFCOM, NICEIC (unconfirmed) | MCS, REFCOM, CHAS; Daikin D1 partner | None listed on page seen | ISO 9001/14001, SafeContractor, CHAS |
| Schema | Present (HVACBusiness, Service, FAQPage, Breadcrumb) | Not checked | Not checked | Not checked |
| Pricing / tools | From prices and instant quote tool: clear advantage | No prices; free quotes, finance | No prices; fixed-price maintenance plans | No prices |

**Content gap matrix**

| Gap | Type | Stage | Priority | Effort | Format |
|---|---|---|---|---|---|
| Unevidenced trust claims (4.9 rating from hundreds, 1,500+ systems, 12+ years, F-Gas/REFCOM/NICEIC) | Trust / proof | Decision | Critical | Low | Confirm with Ian or remove (hub and code) |
| Real reviews and more case studies | Proof | Decision | High | Ongoing | Our Work entry per job with photos |
| Local substance on area pages | Local depth | Decision | High | Medium | Job, photo, villages, town FAQ; start Mansfield, West Bridgford, Nottingham |
| Cost guide | Missing content | Consideration | High | Medium | Pillar post with price table |
| Planning permission accuracy | Accuracy / missing content | Consideration | High | Low | Correct FAQ, then post |
| Service page depth | Thin content | Decision | High | Medium | Process, what is included, FAQs, photos |
| Air-to-air heat pump grant | New topic | Consideration | Medium | Low | Post; only if NXTGEN is eligible to install under the scheme |
| Room use cases (bedroom, loft, garden room) | Missing content | Consideration | Medium | Medium | 2 posts |
| Servicing and fault content | Missing content | Retention | Medium | Low | 2 posts |
| Case study title typo 'West BridgeFord' | Quality | Decision | High | Low | Fix in hub |

**Proposed content plan** (1 pillar + 7 short posts, sized for a one-person business; details in `findings/cluster.md`)

| ID | Title | URL | Month |
|---|---|---|---|
| P | How much does air conditioning cost in Nottingham? | /blog/air-conditioning-cost-nottingham | Jan |
| S1 | Do you need planning permission for air conditioning? | /blog/air-conditioning-planning-permission | Feb |
| S3 | Air conditioning vs heat pump for your home | /blog/air-con-vs-heat-pump | Mar |
| S5 | Air con for a garden room or home office | /blog/garden-room-air-conditioning | Mar |
| S6 | How often should air conditioning be serviced? | /blog/how-often-service-air-conditioning | Apr |
| S7 | Air con not cooling: what to check | /blog/air-con-not-cooling | Apr |
| S4 | Quiet air conditioning for bedrooms | /blog/bedroom-air-conditioning | May |
| S2 | What does air conditioning cost to run? | /blog/air-conditioning-running-costs | Jun |

## 6. AI and agent readiness, grounding check and off-site entity

- **AI Search Readiness:** 32/100 (citability 35, structure 60, multimodal 15, authority 20, technical 25).
- **Lighthouse Agentic Browsing:** 2/3 (Lighthouse 13.8, mobile and desktop). The phone link, contact form and quote wizard are named and usable by agents.
- **Crawlers:** all blocked today. At launch, allow Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot, Applebot. Training bots (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot, cohere-ai) are the owner's choice; see `fixes/03-robots-or-llms.txt`.
- **llms.txt:** missing (optional; Google ignores it).

**Search & Entity Grounding Check (WebSearch Proxy)**: tested 2026-12-22, recheck 2027-01-21. Point-in-time, US-only search tool; results vary by model, session and location.

| Query | Type | Brand appeared | Domain cited | Notes |
|---|---|---|---|---|
| NXTGEN Air Conditioning | Brand | no | no | Resolved to unrelated NexGen firms/products |
| nxtgenairconltd | Brand | no | no | Treated as typo; aviation results |
| air conditioning installers Nottingham | Category | no | no | None observed |
| air conditioning Mansfield | Category | no | no | None observed |
| how much does it cost to install air conditioning in a loft bedroom Nottingham | Use-Case | no | no | None observed |
| air conditioning repair and servicing near Nottingham not cooling | Use-Case | no | no | None observed |

**Off-site entity consistency**

| Platform | Links to site | Name match | Facts | Notes |
|---|---|---|---|---|
| [Companies House](https://find-and-update.company-information.service.gov.uk/company/16480819) |  | True | conflicts with 'since 2012' claim (unresolved) | Incorporated 2025-05-28; ownership to confirm |
| [Instagram](https://www.instagram.com/nxtgenairconltd/) | False | spacing variant | consistent services/area | 26 followers; no website link seen |
| [192.com](https://www.192.com/atoz/business/nottingham-ng15/plumbers/nxtgen-air-conditioning-limited/43839e2889a4a57cc9656230cd2b8864e031918a/comp/) |  | True | not read (403) | Seen as search result title only |
| Google Business Profile |  |  | not found/unknown | sameAs is bare g.page/ |
| Facebook |  |  | not found | placeholder link |
| Checkatrade/TrustATrader/Yell/Trustpilot/Bark |  |  | none surfaced | not proof of absence |

Contradictions:
- Site: 'since 2012' / '12+ years'; Companies House 16480819 incorporated 2025-05-28
- Three addresses: site placeholder (NG1 1AA), Companies House registered office (Hucknall NG15), Cylex listing (Beeston NG9)
- Companies House lists one director whose first name is not Ian; ownership to confirm

## 7. Top 5 copy-paste fixes

Full files are in `fixes/`, and the deploy order is in `fixes/README.md`.

1. **Remove unsupported claims and placeholders.** Use the table in `fixes/05-copy-and-offsite.md` §A: the 4.9 rating, 1,500+ systems, 12+ years, REFCOM/NICEIC/F-Gas, the fake address, 0115 000 0000, placeholder team cards, and the `/#reviews` link.
2. **Business schema as a service-area business** (`fixes/01-organization-schema.jsonld`, replaces `app/layout.tsx:39-75`):
   ```json
   "address": {"@type": "PostalAddress", "addressLocality": "Nottingham", "addressRegion": "Nottinghamshire", "addressCountry": "GB"},
   "telephone": "+447970070021", "sameAs": ["https://www.instagram.com/nxtgenairconltd/"]
   ```
3. **Titles and descriptions for all 26 pages** (`fixes/04-titles-and-descriptions.csv`). Example for /contact: replaces "…Call 0115 000 0000" with the real number.
4. **CLS fix** (`components/blocks/PageFallback.tsx:4`): `min-h-[70vh]` → `min-h-screen`, or render known slugs without a Suspense fallback. That fallback also causes the "content outside `<main>`" finding.
5. **Launch switch** (only after 1–3 are live): Vercel → website project → `NXTGEN_ALLOW_INDEXING=true` → redeploy. Then use Search Console and Bing Webmaster and submit the sitemap.

## 8. Category findings


### Technical SEO (40/100)

**Working:** TLS 1.3, HSTS, nosniff, Referrer-Policy and Permissions-Policy on every response; http:// and www. 308 to https apex in one hop; Self-referencing canonicals on all 26 pages; lang en-GB; one H1 per page; Valid XML sitemap declared in robots.txt (26 URLs).

- **[Critical] Whole site blocked by robots.txt (Disallow: /) while every page says index, follow.** Live robots.txt is 'User-Agent: * Disallow: /' because NXTGEN_ALLOW_INDEXING=false on Vercel (src/app/robots.ts:7). Google, Bing and AI search cannot crawl any page. Deliberate pre-launch, but it is the single blocker for all organic visibility.  
  *Fix:* After the business-data and trust-claim fixes are live, set NXTGEN_ALLOW_INDEXING=true on the Vercel website project (production) and redeploy. *Verify:* curl https://nxtgenairconltd.com/robots.txt shows Allow / and the Sitemap line; GSC URL Inspection shows 'Crawl allowed: Yes'. (Hosting/DNS, effort Low)
- **[High] No privacy, terms or cookie policy; footer links point to /contact.** /privacy, /privacy-policy, /terms, /cookies and /cookie-policy all return HTTP 200 with a noindex not-found page. The footer 'Privacy Policy' and 'Cookie Policy' links and the form consent link go to /contact. The site collects personal data through the contact and quote forms.  
  *Fix:* Publish a privacy policy (UK GDPR) and a cookie policy and link them from the footer and forms. *Verify:* /privacy-policy returns 200 with real policy text; footer link targets it. (Codebase/CMS, effort Medium)
- **[Medium] Soft 404s: unknown URLs return HTTP 200.** Unknown one-segment and slug URLs (e.g. /areas/xyz, /privacy-policy, /llms.txt, /favicon.ico, /home) return 200 with a noindex not-found page, because notFound() fires after streaming starts (app/[slug]/page.tsx, areas/[slug]/page.tsx). Multi-segment paths return 404.  
  *Fix:* Return a real 404 for unknown slugs before streaming (validate the slug in proxy.ts or outside the Suspense boundary). *Verify:* curl -o /dev/null -w '%{http_code}' https://nxtgenairconltd.com/areas/xyz returns 404. (Codebase/CMS, effort Medium)
- **[Medium] Page bodies streamed into a hidden block outside <main>.** On the 18 slug pages (12 areas, 5 services, 1 case study) <main> holds only a skeleton; the H1 and body sit in <div hidden id='S:1'> at the end of <body> and are swapped in by script. Google renders this fine; non-JS crawlers and simple checkers see an 8-word <main>. Text is present in the raw HTML (Mansfield about 460 words).  
  *Fix:* For known slugs, render the content without a Suspense fallback (or read params outside the boundary) so it is in <main> in the initial HTML. *Verify:* Raw HTML of /areas/mansfield has the H1 inside <main>; page_checks.py word_count > 200. (Codebase/CMS, effort Medium)
- **[Medium] Empty /blog is indexable, in the sitemap and linked sitewide.** /blog has 0 posts (79 words) but is in sitemap.xml and the main nav.  
  *Fix:* Set /blog to noindex in the Hub until the first post is published (this also drops it from the sitemap), or publish the cost-guide pillar first. *Verify:* /blog absent from sitemap.xml or has at least 1 post. (Codebase/CMS, effort Low)
- **[Low] Sitemap lastmod is the generation time for services and areas.** 17 service and area URLs share lastmod 2026-12-22T02:29:29Z; those entries also skip the noindex filter (platform/apps/backend/src/application/content/public-cms.queries.ts:111-127).  
  *Fix:* Use each record's updated_at and exclude noindex records. *Verify:* lastmod values differ by page and match the Hub edit dates. (Codebase/CMS, effort Low)
- **[Low] Three areas and the case study get few internal links.** Derby, Grantham and Southwell get about 6 inlinks against 17 for most areas (nearby list slices the first 8, areas/[slug]/page.tsx:52). The only case study is nearly orphaned.  
  *Fix:* Link nearby areas by geography instead of list order; link the case study from /services/domestic and /areas/west-bridgford. *Verify:* Re-crawl: every area page has at least 10 inlinks. (Codebase/CMS, effort Low)
- **[Low] No Content-Security-Policy.** All other security headers pass; CSP absent (next.config.ts notes nonce work is pending).  
  *Fix:* Add a CSP with nonces when GA4 goes in. *Verify:* Response has a content-security-policy header. (Codebase/CMS, effort Medium)

### Content Quality (30/100)

**Working:** Instant quote tool shows a live VAT-inclusive price before asking for contact details (competitors show none); Published 'from' prices; Clear service split: installation, servicing, repairs, domestic, commercial.

- **[Critical] Unsupported trust claims published as fact.** Home, /about and /services say 'Rated 4.9 out of 5 by hundreds of happy homeowners and businesses'; home also claims '1,500+ systems installed', '12+ years', 'since 2012', 'F-Gas, REFCOM and NICEIC accredited', 'fully insured' and a 7-year warranty. The site has 0 reviews; accreditations are open question Q-13; Companies House shows NXTGEN AIR CONDITIONING LIMITED (16480819) incorporated 28 May 2025. The figures trace to seed placeholders (platform/scripts/content/source/site.ts:44-49 'replace with real figures'; content/cms-snapshot.json:47,381,396). Unsubstantiated review and accreditation claims carry UK consumer-protection (CMA/ASA) risk.  
  *Fix:* Remove every claim Ian cannot evidence before indexing is switched on; replace with verifiable facts (registration numbers, real review count once GBP exists). Not legal advice. *Verify:* grep of the live HTML finds no '4.9', '1,500', 'REFCOM', 'NICEIC' unless backed by a register entry or real reviews. (Codebase/CMS, effort Low)
- **[Critical] Placeholder contact data on live pages.** Footer, contact page and JSON-LD show 'Unit 1, Example Business Park, NG1 1AA'. The /contact meta description says 'Call 0115 000 0000' (cms-snapshot.json:67,837) while the real number is 07970 070021.  
  *Fix:* Hub → Site settings: hideStreet, remove street/postcode; Hub → Pages → Contact: fix the description (see fixes/04-titles-and-descriptions.csv). *Verify:* No 'Example Business Park' or '0115 000 0000' in any page. (Codebase/CMS, effort Low)
- **[High] Thin service pages and templated area pages.** Service pages carry about 150-195 words of main content. The 12 area pages carry 231-254 words each and only 15-30% of each is unique (Mansfield vs Beeston about 88% identical once the town name is normalised). Competitor service/city pages run about 900-2,000 words.  
  *Fix:* Rewrite each service page to 600-900 words with process, prices, brands and a photo; give each area page local proof (jobs done there, postcodes, travel time, a local photo). Start with Mansfield, West Bridgford and Nottingham. *Verify:* Every area page has at least 60% unique text (5-word shingles) and at least one local job or photo. (Codebase/CMS, effort High)
- **[High] Almost no first-hand evidence (E-E-A-T).** One real photo across 26 pages; one 87-word case study; 'Meet the Team' shows four cards all labelled 'Team member'; the owner is never named.  
  *Fix:* Add Ian's name and photo, real job photos per service, and 3-5 short case studies with location and system installed. *Verify:* About page names the owner; at least 5 real job photos across service pages. (Codebase/CMS, effort Medium)
- **[High] Planning-permission FAQ may be incomplete.** The home FAQ answer omits conditions the Planning Portal lists (units used solely for cooling are excluded from permitted development; MCS 020(a) noise standard). The source page covers heat pumps, so the right wording for air-to-air units needs checking.  
  *Fix:* Re-check against the Planning Portal and current MHCLG guidance and reword with a source link. *Verify:* FAQ answer cites the current official source. (Codebase/CMS, effort Low)
- **[Medium] Cross-page fact contradictions.** 'Since 2012' vs '12+ years'; two different phone numbers; visible hours include Sunday call-outs but JSON-LD does not; the /areas description omits Newark, Southwell and Grantham; 'West BridgeFord' typo in the case-study title, description and cards.  
  *Fix:* Fix in the Hub once facts are confirmed; correct the typo now. *Verify:* One phone number, one set of hours, sitewide. (Codebase/CMS, effort Low)
- **[Medium] FAQ answers mostly missing from the HTML.** Only the first (open) accordion answer is in the page HTML and rendered DOM; the rest exist only in JSON-LD and the script payload.  
  *Fix:* Add forceMount to the accordion content (components/blocks/DataBlocks.tsx:228, components/ui/accordion.tsx:65) and hide closed panels with CSS. *Verify:* All FAQ answers are present in the raw HTML. (Codebase/CMS, effort Low)

### On-Page SEO (55/100)

**Working:** Unique titles and descriptions on all 26 pages; Titles lead with the service + town; One H1 per page, no heading-level skips.

- **[Medium] Eight titles exceed 60 characters.** /our-work (80), /areas (74), the case study (74), /services/installation (66), /services/commercial (64), /get-a-quote (63), /services (62), /areas/arnold (61).  
  *Fix:* Use the proposed titles in fixes/04-titles-and-descriptions.csv (all at most 60 characters). *Verify:* page_checks.py shows no title-too-long. (Codebase/CMS, effort Low)
- **[Medium] Service meta descriptions are 68-85 characters; repairs and servicing titles omit 'air conditioning'.** Service descriptions are one-line straplines; 'Repairs & Breakdowns Nottingham' and 'Servicing & Maintenance Nottingham' lack the head term.  
  *Fix:* Paste the CSV rows into Hub → SEO for each service. *Verify:* Descriptions 120-155 characters. (Codebase/CMS, effort Low)
- **[Low] Homepage and /areas/nottingham target the same query.** Both aim at 'air conditioning Nottingham'.  
  *Fix:* Keep the homepage as the target; refocus /areas/nottingham on the city postcodes and districts, linking up to the homepage. *Verify:* Distinct titles and H1s. (Codebase/CMS, effort Low)
- **[Medium] 'Reviews' nav link points to a missing anchor.** Header link /#reviews has no matching id on the homepage.  
  *Fix:* Remove the link until real reviews exist, or add the section with a real Google reviews feed. *Verify:* Link removed or anchor exists. (Codebase/CMS, effort Low)
- **[High] Quote CTAs on repairs and servicing pages go to the installation-only quote wizard.** Someone with a broken unit is sent to an installation estimator.  
  *Fix:* Point repairs/servicing CTAs to a callback or contact form with the service preselected. *Verify:* CTA target matches page intent. (Codebase/CMS, effort Low)

### Schema / Structured Data (52/100)

**Working:** All JSON-LD parses and is server-rendered; #business @id resolves on every page; BreadcrumbList on 25 pages passes.

- **[Critical] Placeholder address, geo, hours, founding year and sameAs in HVACBusiness on all 26 pages.** app/layout.tsx:39-75 always emits postalCode and geo (:58, :61) even with hideStreet; sameAs contains empty g.page/ and facebook.com/; openingHours and foundingDate 2012 are unconfirmed; the description says 'F-Gas certified'.  
  *Fix:* Replace with fixes/01-organization-schema.jsonld (service-area business: no street or postcode, verified phone and email, areaServed list). Make postalCode/geo conditional in layout.tsx. *Verify:* Rich Results Test on / shows no placeholder values. (Codebase/CMS, effort Low)
- **[Medium] Area-page Service markup: postalCode on City; compound names.** areas/[slug]/page.tsx:66 puts postcode prefixes on a City; names like 'Arnold & Mapperley' are used as City names.  
  *Fix:* Use areaServed as Place/City with name only, or a GeoCircle; split compound names. *Verify:* Schema validator shows no warnings on area pages. (Codebase/CMS, effort Low)
- **[Medium] Unconfirmed areas in areaServed; 'from' prices marked up as exact prices.** Derby and Long Eaton are listed while coverage is unconfirmed; Offer price uses 'from' prices as fixed.  
  *Fix:* Drop unconfirmed areas; use priceSpecification with minPrice or omit prices. *Verify:* areaServed matches confirmed coverage. (Codebase/CMS, effort Low)
- **[Low] Missing logo and WebSite node; /our-work ImageGallery contentLocation is a string.** /brand/logo-stacked.jpg exists but is unused in markup.  
  *Fix:* Add logo/image and a WebSite node (included in the fix file); make contentLocation a Place. *Verify:* Validator passes. (Codebase/CMS, effort Low)
- **[Info] FAQPage markup on 14 pages.** Google retired FAQ rich results for all sites on 7 May 2026. Harmless; no SERP feature.  
  *Fix:* No action needed. *Verify:* n/a (Codebase/CMS, effort Low)

### Performance (CWV) (74/100)

**Working:** Lab LCP 1.1-2.1 s mobile on home, Mansfield and quote; desktop 0.7-1.4 s; Home and quote CLS about 0; Images WebP with srcset via next/image.

- **[High] Footer layout shift (CLS 0.30) on service and area pages.** The Suspense skeleton is only min-h-[70vh] (components/blocks/PageFallback.tsx:4), so the footer paints and is pushed down when the streamed content arrives. Measured on /services/installation and /areas/mansfield (desktop and 412px).  
  *Fix:* Make the fallback at least min-h-screen, or remove the fallback for known slugs (same fix as the streaming finding). *Verify:* Lighthouse/Playwright CLS < 0.1 on both pages. (Codebase/CMS, effort Low)
- **[Medium] Hero content animates in from opacity 0.** app/globals.css:41-48, HeroBlocks.tsx:52-54, DetailHero.tsx:27 delay the hero paint (LCP).  
  *Fix:* Render the H1 and hero copy visible at first paint; animate only decoration. *Verify:* LCP element is the hero and paints < 2.5 s on mobile. (Codebase/CMS, effort Low)
- **[Medium] Slow HTML on some loads.** TTFB 0.27-1.9 s in Lighthouse, one run 4.2 s; lib/cms/queries.ts:14 uses cacheLife('minutes'). Cause likely, not proven; requests from this test machine entered Vercel outside the UK.  
  *Fix:* Use a longer cacheLife with the existing on-publish revalidation. *Verify:* Repeated TTFB < 0.6 s from a UK location. (Codebase/CMS, effort Low)
- **[Low] Large HTML, decorative animations and unused JS.** Home 375 KB raw (about 51 KB compressed), DOM 1,574 nodes, about 105-136 KiB unused JavaScript.  
  *Fix:* Trim inline SVG and continuous animations; lazy-load the chat widget. *Verify:* Home HTML < 250 KB raw. (Codebase/CMS, effort Medium)
- **[Info] INP not measured.** No field data (no CrUX; site not indexed). Lab clicks mostly 24-136 ms with outliers of 272-536 ms.  
  *Fix:* Re-check with CrUX/PSI 28 days after launch. *Verify:* PSI field INP < 200 ms. (Codebase/CMS, effort Low)

### AI Search Readiness (32/100)

**Working:** Lighthouse Agentic Browsing 2/3 (accessibility tree and CLS pass); Phone, email, contact and quote forms are named and usable by agents.

- **[High] All AI crawlers blocked (deliberate pre-launch).** Same robots.txt block as Technical. With the current robots.ts, flipping the env var allows search and training bots alike.  
  *Fix:* At launch allow search/assistant bots; decide on training bots (fixes/03-robots-or-llms.txt has both options). *Verify:* robots.txt allows OAI-SearchBot, Claude-SearchBot, PerplexityBot. (Hosting/DNS, effort Low)
- **[High] No Google Business Profile, reviews or directory profiles found; brand not grounded.** Search & Entity Grounding Check: brand appeared in 0/6 queries, domain cited 0/6 ('NXTGEN Air Conditioning' resolves to unrelated NexGen firms). Instagram (26 followers) has no website link.  
  *Fix:* Create/verify GBP, link Instagram to the site, add Companies House-consistent details, build 5-10 citations. *Verify:* Re-run the 6 queries on 2027-01-21. (Off-Site Accounts, effort Medium)
- **[Medium] Low passage citability.** Area pages have 27-45 unique words each; few self-contained answer passages with numbers.  
  *Fix:* Add short answer blocks (cost ranges, service intervals, install time) with sources. *Verify:* Each service page has at least 2 quotable 40-80 word answers. (Codebase/CMS, effort Medium)
- **[Medium] Company details not shown on site.** No company number or registered office in the footer (a UK requirement for limited companies). Companies House 16480819 lists one director whose first name is not Ian, so ownership needs confirming first.  
  *Fix:* Confirm with Ian, then add company name, number and registered office to the footer. *Verify:* Footer shows the registered details. (Codebase/CMS, effort Low)
- **[Low] llms.txt absent.** /llms.txt returns a 200 HTML not-found page. Optional; Google ignores it; adding it moves Lighthouse Agentic to 3/3.  
  *Fix:* Optionally add public/llms.txt from fixes/03-robots-or-llms.txt. *Verify:* /llms.txt returns text/plain. (Codebase/CMS, effort Low)

### Images (55/100)

**Working:** No content image missing alt text; Decorative SVGs correctly hidden; WebP + srcset on the one photo.

- **[High] Almost no real photography.** One real content photo across 26 pages; the rest is SVG illustration.  
  *Fix:* Add real job photos (before/after, indoor and outdoor units) to every service page and the main area pages, with descriptive alt text and filenames. *Verify:* At least 10 real photos sitewide. (Codebase/CMS, effort Medium)
- **[Low] 24 pages have no og:image.** Page-level Open Graph replaces the default image (lib/cms/metadata.ts:29); only home and the case study have one.  
  *Fix:* Merge the default og:image into page-level metadata. *Verify:* Every page has og:image. (Codebase/CMS, effort Low)

### Supplementary: visual and mobile

H1 and a call/quote action are above the fold on all four tested pages at 375x812; no horizontal overflow at 320-1920; WCAG 2.2 SC 2.5.8 passes.

- High: mobile menu 'AIR CON' and 'SERVICE AREAS' about 1.2:1 contrast (Header.tsx:388, add text-white)
- High: header phone number clipped at 1280 and 1366px (Header.tsx:182)
- Medium: home hero buttons cut off at 768px (HeroBlocks.tsx:41)
- Medium: chat button covers 'Details' on the quote estimate bar at 640-1023px (ChatWidget.tsx:55)
- Medium: text clipped at 320px in the home H1 and inner-page hero (WCAG 1.4.10)
- Medium: area-page map leaves a blank strip on desktop (CoverageMap.tsx:34, add h-full)
- Low: quote form's first choice below the mobile fold; chat button overlaps content on phones; 9.6px logo tagline

Screenshots: `screenshots/` (e.g. `home_mobile-atf.png`, `areas-mansfield_desktop-atf.png`).

### Supplementary: search experience (SXO)

- 'air conditioning cost uk' is answered by cost guides (9 of 10 results); NXTGEN has none, which is a critical page-type gap.
- Installation and Mansfield pages are the right page type but too thin and have no proof (about 385 and 423 words, including header and footer, against 900–2,000 for competitors).
- The broken-unit persona is served worst: the repairs/servicing CTAs lead to the installation quote wizard.
- Strength: the instant VAT-inclusive price before contact details. None of the competitors checked show prices.

Details: `findings/sxo.md`.

### Supplementary: local SEO (21/100, free tier)

- No Google Business Profile found or linked (Maps couldn't be read, so its existence is unknown). This is the biggest local lever.
- Three different addresses: site placeholder (NG1), Companies House registered office (Hucknall NG15), Cylex listing (Beeston NG9).
- No company number or registered office on the site.
- Map-pack competitors: Nottingham: Polar Air, S.H Refrigeration, Trent Refrigeration, Atkins AC. Mansfield: Chill and Hybrid, both based in Mansfield, so 'Mansfield first, top 3' in the strategy is optimistic.
- Correction to `SEO-STRATEGY.md`: drop the 'Heat pump supplier' GBP category (R-01: no heat pumps). Grantham, Newark and Southwell are confirmed (R-14); only Derby and Long Eaton are open.

Details: `findings/local.md`.

### Supplementary: backlinks

Not measured (the Common Crawl lookup hit its download limit and there are no Bing credentials). A domain that launched in 2026 and is blocked from crawling is expected to have almost no links.


### Corrections to the audit's working notes

- There are 12 area pages plus the /areas hub (not 13 area pages).
- '8 words' on service and area pages is a measurement artifact of streaming. The real text is 230–460 words, including header and footer.
- The lazy-loaded image on home and /our-work is a gallery card, not the hero, and causes no layout shift.
- One more risk, not an SEO finding: the API enforces Cloudflare Turnstile if `TURNSTILE_SECRET` is ever set, but the website sends no token. Today it isn't set (`render.yaml`), so leads work. Setting it without adding the widget would reject every lead.
