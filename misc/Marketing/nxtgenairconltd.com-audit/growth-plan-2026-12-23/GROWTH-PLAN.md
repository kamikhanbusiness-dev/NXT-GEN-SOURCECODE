# NXTGEN Air Conditioning: local SEO, conversion, Hub and SEO-agent plan

Audit date **23 Dec 2026** · Site live and indexable since 22 Dec 2026 · Builds on [`../FULL-AUDIT-REPORT.md`](../FULL-AUDIT-REPORT.md), [`../ACTION-PLAN.md`](../ACTION-PLAN.md) and [`platform/docs/SEO-STRATEGY.md`](../../../../platform/docs/SEO-STRATEGY.md). It does not repeat them.

Plain-English summary for Ian: [`00-SUMMARY-FOR-IAN.md`](00-SUMMARY-FOR-IAN.md).

**Evidence labels.** **C** = Confirmed (URL, file or command output named) · **L** = Likely (strong indirect evidence) · **NC** = Could not check (reason given).
**Owners.** *Agency* = us (dev and SEO) · *Ian* = client · *Both*.

---

## 0. Inputs and assumptions

| Input | Status | Assumption used |
|---|---|---|
| Search Console / GA4 | GSC verified 22 Dec. No API access yet (no service account). GA4 **not installed** (C: no `gtag` in live HTML; `ga4MeasurementId` empty) | No traffic or ranking baseline exists. Every number below is a target range, not a measurement |
| Google Business Profile | **None found** (L: the search for "NXTGEN Air Conditioning" Nottingham returns no listing; Ian hasn't answered Q-16) | Treat as not existing. Create as a service-area business |
| Stack | Next.js 16 website (Vercel), NestJS API (Render, Frankfurt), Supabase London, Vite Hub (Vercel). Repo `kamikhanbusiness-dev/NXT-GEN-SOURCECODE` | Code was read directly |
| Hub access | Full code access, plus read-only Supabase Management API for auth settings | No login to the live Hub UI was used. No data was changed |
| Quotes/month, close rate, job value | **Missing** | Can't model revenue. Production data from 3 Dec looks like demo data (see memory/hosting notes) |
| Reviews, F-Gas, accreditations | **None evidenced.** Unverified claims were removed on 22 Dec (Q-13) | Nothing is claimed until Ian sends documents |
| Budget / hours | **Missing** | Plan sized for about 2 agency days a month plus 1 hour a week from Ian. No paid links or tools beyond about £50/month without approval |
| Priority services | Not stated. Prices suggest installs (£1,600+ domestic, commercial higher) are the money jobs | Priority: domestic installs > commercial installs > servicing > repairs |

## Update 23 Dec: job photos received from Ian

Ian sent 80 job photos on 22 Dec. They're catalogued in `../ian-photos-2026-12-22/PHOTO-CATALOGUE.md` (local only, git-ignored because the repo is public). What changes:
- **G6 (proof):** the job-photo part is unblocked. There are 10 dated, located jobs between Sep and Nov 2026. Strongest case studies: Claypole (A) and Long Bennington (B), both near Newark; Hucknall (H). F-Gas, REFCOM, insurance and reviews are still missing.
- **G8 (town pages):** the order changes to match where the real jobs are: **Hucknall → West Bridgford → Newark/Grantham → Nottingham**. There are no photos yet for Mansfield or Beeston, so those wait.
- **Keyword map, brand row:** the photos show Samsung (mostly, including WindFree), Hitachi and Daikin. A Samsung page is the natural first brand page, but only if Ian confirms he is an approved installer.
- **Services:** the photos show multi-room, floor-console and concealed ducted installs. Each one is worth a line on `/services/domestic` with a photo. (The ducted photos show the site mid-job, so ask Ian for a finished one first.)

## Status of the "already observed" items

| Observation | Status today | Evidence |
|---|---|---|
| Sitemap 26 URLs, same lastmod | **C, still true.** 26 URLs, every `<lastmod>` = `2026-12-22T07:11:48.774Z`. Cause: the 22 Dec content migration touched every row; the sitemap does use real edit times. It will spread out as pages get edited. Low impact | `curl /sitemap.xml` |
| Derby and Long Eaton listed but no area page in sitemap | **C, partly changed.** Both pages exist (200) with `noindex, follow` (deliberate, waiting on Q-14). They are **still listed as served towns in the footer of every page** and linked from `/areas`. This contradicts itself | `/areas/derby` meta robots; home footer text "…Beeston Long Eaton Derby Newark…" |
| Only one project | **C.** `/our-work` lists only `/our-work/loft-bedroom-air-conditioning` | sitemap, `/our-work` |
| No reviews, street address, F-Gas on homepage; certification "on request" | **C.** No review content. Service-area format with no street (intended). F-Gas only in an FAQ: "You are welcome to ask to see certification details" | home HTML text |
| "Air Con" and "Service Areas" nav unlinked | **C, and worse than it looks.** Both are `<button>`s. Their mega-menu panels are only mounted when opened (`{megaItem && (` in [`Header.tsx:206`](../../../../platform/apps/website/src/components/layout/Header.tsx)), and the mobile accordion is closed. **Server HTML of the homepage contains zero links to any `/areas/{town}` page** (only `/areas`) | `grep href="/areas` home.html → 1 |
| Hub noindex, nofollow | **C.** Meta tag plus `X-Robots-Tag: noindex, nofollow`. HSTS and `X-Frame-Options: DENY` present. `hub…/robots.txt` returns the app HTML (SPA fallback), which doesn't matter given the header | `curl -I hub…` |

---

## 1. Gap table

Priority: **P0** this week / blocks ranking or creates legal risk · **P1** within 30 days · **P2** within 60–90 days · **P3** nice to have.

| # | Issue | Evidence | Impact | Effort | Fix | Owner | Pri |
|---|---|---|---|---|---|---|---|
| G1 | **Source repo is public** and contains client documents and WhatsApp chat logs | C: `gh repo view` → `PUBLIC`; 12 tracked files under `misc/Client-docs/` incl. `client-brain/chat-log/*.md`. Raised 21 Dec, still open | UK GDPR exposure (Ian's and possibly customers' personal data), and reveals infrastructure | 1–2 h | Make the repo private today (owner Kami). Then remove `misc/Client-docs` from history (`git filter-repo`) or move it to a private store; rotate any secrets ever committed | Agency | **P0** |
| G2 | **No Google Business Profile** | L: no listing found; Q-16 open | Can't appear in the map pack at all, which is the primary goal | 2 h of agency time + Ian's verification video | Create a service-area profile on Ian's Google account (agency = Manager). Primary category *Air conditioning contractor*; secondary *Air conditioning repair service*, *HVAC contractor*. Hide the address (he has no premises, so SAB is correct under Google's [service-area guidance](https://support.google.com/business/answer/9157481)). Up to 20 service areas = the towns on the site. Website link `/?utm_source=gbp&utm_medium=organic`. **Never** use a virtual office or someone else's address | Both | **P0** |
| G3 | **Area and service pages are invisible to crawlers through the nav** | C: mega panels conditionally rendered ([`Header.tsx:206`](../../../../platform/apps/website/src/components/layout/Header.tsx)); footer towns are plain text, not links; only `/areas` links to towns | Area pages get almost no internal link equity and rely on the sitemap. This weakens the pages meant to rank in each town | 2–4 h | Always render both mega panels in the server HTML and hide them with CSS (`hidden lg:group-hover:block` / `data-open`), not by unmounting. Mobile accordion: Radix `forceMount` + `hidden`. Make each footer town a `<Link href="/areas/{slug}">` (indexable towns only). Add a "Areas we cover" link row on each service page and "Services in {town}" links on each area page | Agency | **P0** |
| G4 | Footer and `/areas` advertise Derby and Long Eaton while their pages are noindex | C (see above) | Mixed coverage signals; risk of leads from areas he may not cover | 15 min | Until Q-14 is answered, take Derby and Long Eaton out of the footer list and the `/areas` grid (data-driven: show only `indexable` areas). Then either delete the pages (410) or write them properly | Agency | **P1** |
| G5 | **Quote source attribution is lost on the way to the quote form** | C: [`lib/leads.ts:28-37`](../../../../platform/apps/website/src/lib/leads.ts) reads `utm_*`, `referrer` and `landing_path` from the page where the form is submitted. Typical path *Google → /areas/mansfield → /get-a-quote*: UTMs are gone, `landing_path=/get-a-quote`, `referrer` = our own page. The Hub never displays `attribution` (C: no match in `apps/admin-portal/src`) | Can't tell Ian which channel, page or town produced a quote. Cost per quote and the SEO return can't be calculated | 0.5–1 day | Capture first-touch on the first page view (landing path, external referrer, UTMs, gclid) in `sessionStorage` and send it with every form. Add a "Source" column and filter in Hub → Sales (derive *Google organic / Google Maps (utm_source=gbp) / Ads / Instagram / Direct / Referral*). **PECR:** check current ICO guidance first; the Data (Use and Access) Act 2025 changed the storage exemptions. If in doubt, fold it into the consent banner (G7) | Agency | **P0** |
| G6 | No trust proof on money pages | C: no reviews, F-Gas "on request", one project, no owner name on `/about` | Competitors show REFCOM/F-Gas, years, brand approvals, case studies. Conversion and E-E-A-T both suffer | Ian: 1 h to gather; Agency: 1 day | When Ian sends documents: F-Gas company certificate number + REFCOM link in the header strip and footer; insurance line; Ian's name and photo on `/about`; 10+ captioned job photos; 3 case studies in `/our-work` (town, system, before/after, customer quote). Re-add `AggregateRating` **only** for reviews shown on the page | Both | **P1** |
| G7 | GA4 missing; no consent banner | C: no gtag in HTML; `layout.tsx:146` would load GA4 unconditionally once an ID is set | No conversion data; GA4 without consent would breach PECR | 0.5 day | Consent banner (Consent Mode v2, default denied). GA4 with key events `quote_submitted`, `contact_submitted`, `callback_submitted`, `phone_click`, `whatsapp_click`, `estimator_step_n`. Link GA4 ↔ GSC | Agency | **P1** |
| G8 | **Area pages are near-duplicates** | C: main content 278–301 words each; only **19–26 %** of each page's 5-word phrases are unique to it (mean pairwise Jaccard 0.62). Measured on all 12 area pages | Matches Google's description of doorway or scaled pages: likely filtered or not indexed; weak for "air conditioning {town}" | 1 day per town (needs Ian's job info) | Quality gate: a town page stays indexable only with ≥ 1 real local job (photo + short write-up), local postcodes or villages, travel time, a town-specific FAQ, and ≥ 50 % unique text. Do Nottingham, Mansfield, West Bridgford, Beeston first (60 days). **Recommendation (judgement call):** if no local job exists for Carlton, Southwell or Grantham by day 60, set those to noindex and keep them out of the sitemap until there is one | Both | **P1** |
| G9 | Hub accounts: MFA available but not used; weak password policy | C: Supabase auth `mfa_totp_enroll_enabled=true` but no enrolment or `aal2` code in the Hub or API; `password_min_length=6`, no required characters; `sessions_timebox=0`, `sessions_inactivity_timeout=0`. Ian's first password was weak (1 Dec note) | One phished password = full control of site content, contact details and customer data | 1–1.5 days | Add TOTP enrolment to the Hub profile page; require `aal2` for Owner (`super_admin`) in the API guard and RLS (`auth.jwt()->>'aal'`); minimum 12 characters plus a leaked-password check; inactivity timeout of 12 h for Owners | Agency | **P1** |
| G10 | Edits to site settings, services, areas and the estimator go live instantly, with no preview or one-click undo | C: `saveSettings` writes directly ([`site.use-cases.ts:17`](../../../../platform/apps/backend/src/application/site/site.use-cases.ts)); only **pages** have draft/publish/revisions/restore. Revisions are recorded for `site_settings` and `menus` (content-revision trigger) but there is no restore UI. Phone is validated (UK regex) | One mistyped phone number changes NAP sitewide and in schema; a noindex toggle or slug change on a service can drop a ranking page | 2–3 days | (a) "Danger fields" confirmation: phone, email, business name, noindex, slug, robots → show a diff and require re-typing. (b) Restore-from-history for site settings, services, areas and the estimator, using the existing revisions and audit tables. (c) Changing a slug creates a 301 in `redirects` automatically. (d) A post-save check that calls the agent's health check (§6) | Agency | **P2** |
| G11 | Pipeline can't show won/lost or value | C: quotation statuses `new/scheduled/rejected/expired`; visits `scheduled/done`; no price, outcome or value fields (`20261203000012_sales_revamp.sql`) | Can't report won revenue or close rate by source, which is the business KPI | 1.5–2 days | Add a visit outcome `won / lost / no_decision` with `job_value_pence` and `lost_reason` (enum: price, timing, went elsewhere, no response, not viable). Report: quotes → visits → won, £ by source and by town | Agency | **P1** |
| G12 | No response-time tracking or follow-up prompts | C: `decided_at` / `last_contacted_at` exist but there is no SLA metric, overdue view or reminder | Speed to lead strongly affects close rate in trades (L, industry norm) | 1 day | Dashboard tile "median time to first contact (working hours)"; a red badge when New is older than 2 working hours; a daily 8am email to Owner with New and overdue items; a follow-up date on Contacted leads | Agency | **P1** |
| G13 | Retention promised in the privacy policy is not enforced | C: the privacy policy states retention periods (Q-20 draft: enquiries 2 years); no purge or anonymise job anywhere in migrations or backend | UK GDPR storage-limitation breach once data ages; also no tooling for access or erasure requests | 1 day | Nightly job: anonymise leads and quotations closed > N months (N per Ian's answer to Q-20), including `audit_logs` personal fields and backups' rolling window. Hub "Export / erase this person" action, logged in the audit log. Confirm ICO fee registration (Q-20) | Both | **P1** |
| G14 | Thin service pages and no supporting content | C: `/services/installation` ≈ 380 words total text; blog 0 posts (noindex, correct) | Can't compete with Lee Jackson / MAC (≈ 2,300 words, brand and case-study content) | 1 day per page | See the keyword map (§2): rewrite 5 service pages; add a cost guide and problem pages | Agency (+ Ian for facts) | **P1–P2** |
| G15 | No directory or citation presence | L: brand search finds no NXTGEN listing on any directory; Cylex shows his phone at a Beeston address (Q-18) | Weak entity signals; inconsistent address | 0.5 day + ongoing | After the GBP exists: Bing Places, Apple Business Connect, Facebook, Yell, Checkatrade or TrustATrader (vetted, with reviews), FreeIndex, Thomson Local; fix or remove Cylex. Name, phone and URL identical everywhere | Agency | **P2** |
| G16 | Core Web Vitals: no field data | NC: the PageSpeed API daily quota was exhausted today; no CrUX data for a new site. Lab data 22 Dec after fixes: CLS 0.000 on service and area pages (`../IMPLEMENTATION-STATUS.md`) | Probably fine; can't confirm field LCP or INP | — | Agent checks weekly (§6). Homepage HTML is 367 KB (C), so trim the inlined RSC payload if LCP > 2.5 s | Agency | **P3** |
| G17 | Company details in the footer | C: fields exist but are empty (Q-15 open) | Legal requirement for limited companies (Companies Act disclosure); trust | 10 min after Ian answers | Fill company number and registered office in the Hub | Ian → Agency | **P1** |

Things that are **fine** (C): HTTPS and `www` → apex 308; trailing slash 308; unknown URLs return 404; canonicals self-referencing on all pages checked; robots.txt allows `/` and disallows `/api/`; `HVACBusiness` + `Service` + `BreadcrumbList` + `FAQPage` JSON-LD with E.164 phone and no fake address; Bing and IndexNow wired; API docs not exposed (`/docs` 404); admin API returns 401 without a token; CORS limited; Helmet CSP on the API; append-only audit log with an audit page in the Hub; nightly encrypted DB backup with a tested restore (21 Dec); row-level security on every table.

---

## 2. Keyword-to-page map

Search volumes: **NC**. There is no Keyword Planner or GSC data yet, and none are invented here. Validate with Google Keyword Planner (free with an Ads account) and GSC once 4–6 weeks of data exist. "Intent" and "difficulty" are qualitative judgements from the SERP results seen on 23 Dec.

| Target query (primary) | Page | Status | Notes / supporting queries |
|---|---|---|---|
| air conditioning nottingham | `/` (home) | exists | aircon nottingham, air con company nottingham. **Hardest term**: every competitor's homepage title targets it |
| air conditioning installation nottingham | `/services/installation` | exists, thin | air con fitting, split system installation. Title currently "NXTGEN Air Conditioning Installation Nottingham": put the query first |
| home air conditioning nottingham | `/services/domestic` | exists, thin | bedroom air con, loft air con, quiet split system |
| commercial air conditioning nottingham | `/services/commercial` | exists, thin | office air con, shop, restaurant, server-room cooling (only if he does it) |
| air conditioning servicing nottingham | `/services/servicing` | exists, thin | aircon maintenance contract, annual service, F-Gas leak check |
| air conditioning repair nottingham | `/services/repairs` | exists, thin | air con engineer nottingham, emergency (only if Q-17 = yes) |
| air conditioning cost uk / nottingham | **`/air-conditioning-cost`** (new) | missing | Price guide using his real "from" prices (Q-01): single room, multi-split, loft, running costs. The estimator is the call to action. High commercial intent; competitors don't publish prices (C: none of the 5 homepages show prices) |
| air conditioning {town} ×10 | `/areas/{town}` | exist, near-duplicate (G8) | Only one page per town. Don't create "{service} {town}" pages until each town page has real proof |
| air conditioning for loft / bedroom / conservatory / garden room | `/air-conditioning-for-homes/{room}` or blog | missing | Only rooms he has real jobs for. Link to `/our-work` items |
| {brand} air conditioning installer nottingham (Mitsubishi Electric, Daikin…) | `/brands/{brand}` | missing | **Only if** he is an accredited installer for that brand (Q-09). Then get a link from the brand's installer finder |
| air con not cooling / leaking water / smells / making noise | `/help/{problem}` (problem pages) | missing | Each one leads to repairs and the callback form. Short, factual answers suit AI Overviews |
| do i need planning permission for air conditioning | blog | missing | Permitted-development rules in England: check the current gov.uk wording before publishing |
| how often should air con be serviced | blog → `/services/servicing` | missing | |
| NXTGEN air conditioning (brand) | `/`, GBP | exists | Should rank within 2–4 weeks; a leading indicator |
| heat pump terms | — | **excluded** | Ian doesn't do heat pumps (R-01). Don't target them |

**Cannibalisation check (C):** the home title is "Air Conditioning Nottingham", and `/areas/nottingham` is "Air Conditioning Nottingham City". They compete for the same query. Fix: give the home page the Nottinghamshire-wide query ("Air Conditioning Nottingham & Nottinghamshire") and make `/areas/nottingham` clearly about the city (NG1–NG8 postcodes, city-centre offices and flats). Or noindex `/areas/nottingham` until it's genuinely different. Recommend the first option.

---

## 3. Local SEO

| Item | Finding | Fix |
|---|---|---|
| GBP | L: none (G2) | Create it. Weekly photo posts; seed Q&A from site FAQs; services with "from" prices if Ian agrees; hours = site hours |
| Categories | n/a | Primary *Air conditioning contractor*. Never *Heat pump supplier* |
| Reviews | C: 0 anywhere | Short review link sent by WhatsApp after every job (template in §5 of `SEO-STRATEGY.md`); QR card for the van and invoices. **No incentives, no gating, no reviews from family or staff.** Reply to every review within 48 h |
| NAP | C: site and schema = `NXTGEN Air Conditioning · 07970 070021 · Nottingham, Nottinghamshire`. L: the Cylex listing has a Beeston address (Q-18); Companies House registered office in Hucknall (Q-15) | Pick one exact name (recommend "NXTGEN Air Conditioning Ltd") and use it on GBP, the site footer and every directory. The registered office can appear in the footer as a legal disclosure; it doesn't have to be the GBP address |
| UK directories | L: none | Order: Bing Places → Apple Business Connect → Facebook → Yell → Checkatrade **or** TrustATrader → FreeIndex → Thomson Local. Track them in a sheet (agent memory, §6) |
| Local links | none known | Real only: brand installer finders (if accredited), wholesalers, local builders, electricians and loft-conversion firms he works with, a sponsorship (club or event), a Nottingham Post or West Bridgford Wire heatwave story in June. **No bought links, no PBNs, no link swaps at scale** |

---

## 4. Competitor comparison

**Map pack: NC.** The search tool used today is US-based and can't render the Nottingham map pack; no Places API key is set up. Google review counts and ratings are therefore **not stated for anyone**. Next step: a geo-grid check (DataForSEO or Local Falcon) or a manual incognito check from an NG postcode. The agent MVP does this (§6).

**Organic:** the five businesses below appeared at the top of the organic results for "air conditioning installers Nottingham" on 23 Dec 2026 (search-tool ordering, which may differ from google.co.uk). Data from their homepages, fetched 23 Dec. Their claims are as they state them, not verified.

| Business | Page ranking | Words (home) | Structured data | Trust signals on page (self-stated) | Gap vs NXTGEN |
|---|---|---|---|---|---|
| Lee Jackson Air Conditioning ([leejacksonac.co.uk](https://www.leejacksonac.co.uk/)) | Homepage | ~2,350 | LocalBusiness, geo, address | "20 years in business"; Mitsubishi and Daikin mentioned repeatedly; case studies; Basford address | Depth (2.5×), brand content, case studies, years |
| Midland Air Conditioning / MAC ([midlandaircon.co.uk](https://www.midlandaircon.co.uk/air-conditioning/air-conditioning-nottingham/)) | **Dedicated Nottingham page** on a regional site | ~2,300 | LocalBusiness, Service | Mitsubishi (13 mentions), Daikin, Trustpilot, 4 case-study mentions, warranty | Regional authority; a strong local landing page; reviews platform |
| RHPS ([rhp-services.co.uk](https://rhp-services.co.uk/air-conditioning/)) | Service page | ~1,190 | Organization | "Since 1983 / 42 years", F-Gas | Longevity; covers Grantham and Newark too (direct overlap) |
| Calladine HVAC ([calladinehvac.com](https://www.calladinehvac.com/)) | Homepage | ~640 | FAQPage, address | "REFCOM F-Gas registered", "10+ years" | Shows accreditation up front, with less content than us. Proof beats length |
| Atkins AC ([atkinsac.co.uk](https://www.atkinsac.co.uk/)) | Homepage | ~1,000 | HVACBusiness, hours, geo | Founded 2024, "20 years combined experience", Daikin and Mitsubishi | **Closest peer** (new firm). Shows how to frame a young company honestly: team experience instead of company age |

Also seen in the organic results: Greenwood Cooling (Mitsubishi accredited; the page didn't fetch), Not Just Cooling, Fostair, Grange Technical Services, Trent Refrigeration.

**Directories (separate):** Checkatrade results seen 23 Dec: BSM Air Conditioning, Kirkby-in-Ashfield, 9.83/10 from 73 reviews ([profile](https://www.checkatrade.com/trades/bsmairconditioning)); Island HVAC, NG6, 22 reviews in the last 12 months ([profile](https://www.checkatrade.com/trades/islandhvacsystemsltd)); PRP Air Conditioning 10.00 from 26 reviews (but based in Loughborough). These directory pages themselves rank for "{town} air conditioning", so a vetted Checkatrade or TrustATrader profile is both a citation and a second way to appear on page one.

**What wins in this market (L, from the above):** visible accreditation (REFCOM/F-Gas), years or team experience, brand-installer status, real case studies, and a dedicated local page with depth. NXTGEN currently has the best technical base (fast, clean schema, estimator) and the weakest proof.

---

## 5. Hub findings and recommended features

### 5a. Quote pipeline

| Area | Finding | Label |
|---|---|---|
| Sources | Quotations (`website_quote`, `form`) and leads (`contact_form`, `callback`, `manual`, `estimate_email`) recorded. Marketing attribution stored but wrong for multi-page journeys and not shown (G5) | C |
| Statuses | Quotation New → Scheduled / Rejected / Expired; Lead New → Contacted → Visit scheduled / Not interested; Visit Scheduled → Done. Enforced by DB triggers; activity append-only | C |
| Response time | Data exists (`submitted_at`, `decided_at`, `last_contacted_at`); no metric, SLA or alert (G12) | C |
| Follow-up | No reminders, no follow-up date | C |
| Won/lost value | Not modelled (G11) | C |
| Notifications | Email to the Owner through the outbox (Resend verified 21 Dec) | C |
| Live journey test | Forms **not submitted** (no approval given). Estimator page renders server-side (C: `/get-a-quote` 200, 532 words) | NC |

**Recommended features, in order:** (1) first-touch attribution and a Source column; (2) outcome won/lost + £ value + lost reason; (3) a speed-to-lead tile, overdue badges and an 8am digest; (4) a follow-up date and "chase" list; (5) a review request: when a visit is marked **won and done**, show a one-tap "Send review link" (WhatsApp deep link or email) and record that it was sent. **It must never filter by sentiment** (review gating breaks Google policy); (6) a monthly report page: quotes, visits, won £, by source and town, CSV export.

### 5b. Publishing safety

| Can a Hub edit break… | Today | Label |
|---|---|---|
| SEO (noindex, slug, title) | Yes, instantly. Services and areas have no draft; a slug change doesn't create a redirect automatically (L: no auto-insert into `redirects` found in the use-cases) | C / L |
| Forms | The estimator config saves live; the API re-validates and re-prices server-side, so a broken config fails safely but could stop quotes | C / L |
| Contact details | Phone validated as UK format, but saves live sitewide plus schema; no confirmation | C |
| Rollback | Pages: yes (revisions + restore). Settings, menus, services, areas, estimator: history in the DB, no restore button | C |
| Preview | Pages: yes (preview tokens). Others: `SitePreview.tsx` exists for settings; not checked live | C / NC |

**Recommended:** G10 (a–d), plus a "Site health" panel in the Hub fed by the agent's daily check: robots, sitemap count, money-page index status, phone in the HTML matching settings.

### 5c. Security

| Control | State | Label |
|---|---|---|
| Login | Supabase email+password; sign-ups disabled | C |
| Roles | Owner (`super_admin`) and Worker; RLS authoritative; Workers see only their visits | C |
| MFA | TOTP enabled in Supabase but not exposed or enforced in the Hub (G9) | C |
| Password policy | Minimum 6; no complexity; no session timeout | C |
| Audit log | Append-only `audit_logs` with old and new data; Hub audit page | C |
| Backups | Nightly encrypted GitHub Action (`db-backup.yml`), restore tested 21 Dec; Supabase's own daily backups on top | C |
| API exposure | Swagger off in production; admin routes 401; CORS allow-list; Helmet CSP; rate limits and honeypot on public forms | C |
| Repo | **Public, with client documents** (G1) | C |
| Secrets hygiene | Tokens pasted in chat on 1 Dec and 21 Dec; rotation still listed as open; `~/.nxtgen-migration.env` still present on the dev machine | C (from project notes; rotation status not re-verified) |
| Pen test / dependency audit | Not done | NC |

### 5d. UK GDPR

| Item | State | Label |
|---|---|---|
| Privacy, cookie and terms pages | Live (draft wording, Q-20) | C |
| Consent | Marketing consent checkbox on leads (`consent_marketing`); no cookie banner, and none needed **until** GA4 or ads tags are added (G7) | C |
| Retention | Stated, not enforced (G13) | C |
| Subject access / erasure | No tooling; would be manual SQL | L |
| Data minimisation | `ip_hash` (not raw IP) stored on quotations; Workers get only the job fields | C |
| ICO fee | Unknown (Q-20) | NC |
| Public repo with personal data | G1 | C |

---

## 6. SEO agent specification

### Principles
- **Read widely, write narrowly.** It reads every data source. It may only **draft**: page drafts in the Hub (pages already have draft/publish), PRs on a branch, or message drafts. A human must approve anything published, sent or deleted. Enforced by credentials, not by prompt: the agent's DB role has no `publish` grant, its GitHub token can't merge, and it has no GBP write scope.
- **Never invents data.** Every claim in a report carries its source and fetch time. If a source fails, the report says "no data", never estimates.
- **Policy guardrails in the system prompt and the checks:** no review gating or incentives, no bought links, no doorway pages, no claims without evidence in the "verified facts" store.

### 6a. MVP (build in about 3–4 days; run weekly + daily health)

| Part | Spec |
|---|---|
| Runtime | GitHub Actions cron in the existing repo (once it is private) or a Claude scheduled task. Node script plus one LLM call to write the summary. Model: Claude Sonnet 5.5 for the weekly write-up (cost and quality); deterministic code for every check |
| Data sources | (1) **GSC API** (service account added as a restricted user): queries, pages, clicks, impressions, position, plus URL Inspection for 15 money pages. (2) **Bing Webmaster API** (key already held). (3) **Site crawl** of the sitemap: status, canonical, robots meta, title, H1, word count, JSON-LD validity, phone in HTML = Hub phone, banned strings (placeholders, unverified claims list). (4) **PageSpeed/CrUX API** with its own API key (fixes today's quota problem). (5) **Hub DB** through a read-only Postgres role on views only (`v_quotes_by_source_week`, `v_response_times`, `v_outcomes`): counts and £, **no personal data** |
| Schedule | Daily 06:00 UK: health check (crawl + robots + sitemap + uptime of `/`, `/get-a-quote`, `api…/health`). Weekly Monday 07:00: full report |
| Memory | Postgres schema `seo_agent` (same Supabase project, separate role): `snapshots` (date, metric, page, value, source), `findings` (id, first_seen, last_seen, status open/accepted/done/dismissed, owner), `actions_log` (what was drafted, who approved). A `facts.yml` in the repo holds verified business facts (F-Gas no., years, areas) that drafts may use, nothing else |
| Outputs | Weekly markdown report (top 5 recommendations ranked by impact × confidence ÷ effort, what moved, quotes and £ by source, findings opened and closed) to email or Slack, plus a Hub "SEO" page later. Drafts as PRs or Hub page drafts |
| Alerts (immediate) | robots.txt disallows `/`; any money page noindex, 4xx/5xx or canonical changed; phone or email in the HTML ≠ Hub settings; sitemap URL count drops > 10 %; homepage or quote page down 2 checks in a row; **zero quotes for 72 h between April and September** (or 7 days otherwise); GSC manual action or security issue |
| Failure handling | Each source is fetched independently with 3 retries and backoff; a failed source is marked `stale` in the report instead of stopping the run. A dead-man alert fires if no successful run in 26 h (daily) or 8 days (weekly). Schema-validate every API response. LLM step optional: if it fails, send the raw tables |
| Cost (estimate, check current pricing) | GSC, Bing, PSI, CrUX, GitHub Actions minutes: £0 at this volume. LLM: one weekly summary, small; set a hard monthly cap (for example £10) in the API console. Dev: 3–4 days |

### 6b. Version 2 (after 60 days, if MVP is used)

| Addition | Source | Notes |
|---|---|---|
| Map-pack geo-grid | DataForSEO Maps or Local Falcon (paid, metered) | 7×7 grid around Nottingham, Mansfield, West Bridgford, Beeston for 5 keywords, every 2 weeks. Budget cap in config |
| Reviews monitor | GBP API (needs Google approval) or manual CSV | New-review alert plus a **draft** reply for Ian to approve |
| GBP insights | GBP Performance API | Calls, direction requests, website clicks |
| Competitor watch | Monthly fetch of the 5 competitor pages + their GBP review counts (via geo-grid provider) | Diff: new pages, new claims, review velocity. Report only facts fetched |
| GA4 | GA4 Data API | Key events by landing page and source |
| Content drafting | LLM using `facts.yml` + job photos Ian uploads in the Hub | Drafts area-page sections or case studies **as Hub drafts** that a human publishes |
| Hub panel | Small "Site health / SEO" page reading `seo_agent` | Ian sees the same numbers as the report |

---

## 7. 30 / 60 / 90-day roadmap

| Window | Agency | Ian | Exit criteria |
|---|---|---|---|
| **Days 1–30** (to 22 Jan) | G1 repo private + purge · G3 nav and footer links · G4 Derby/Long Eaton · G5 attribution + Source column · G7 consent + GA4 · G9 MFA · create GBP (G2) · fix titles (home vs Nottingham cannibalisation) · GSC service account + agent MVP health check | Answer the 7 questions in the summary · GBP verification video · first 10 photos · F-Gas/REFCOM/insurance docs · start review requests | GBP verified · brand query shows the site + GBP · GSC: ≥ 20/26 indexed · attribution visible in the Hub · 0 P0 open |
| **Days 31–60** (to 21 Feb) | G6 proof on site · G11 won/lost + £ · G12 speed-to-lead · G13 retention · rewrite installation + domestic pages · enrich Nottingham, Mansfield, West Bridgford, Beeston (G8) · `/air-conditioning-cost` · 3 case studies · citations batch 1 (G15) · agent weekly report | 2+ reviews a week · 2–4 GBP photos a week · confirm prices for the cost page | ≥ 8 Google reviews · all 4 priority town pages pass the quality gate · first non-brand impressions on town queries |
| **Days 61–90** (to 23 Mar) | Remaining service pages · problem pages (4) · G8 decision on Carlton, Southwell, Grantham · G10 publishing safety · citations batch 2 · first local-link outreach (suppliers, partners) · agent v2 geo-grid (if budget approved) | Keep reviews and photos going · intro to 2–3 trade partners for links | ≥ 15 reviews · map pack (any position in top 10) in 2+ towns on the grid · cost per quote known · everything indexed by April for the summer peak |

**After 90 days:** expand to nearby areas only where real jobs exist (likely candidates by coverage: Ilkeston, Long Eaton/Derby **if** Q-14 = yes, Loughborough only if he starts covering it). UK-wide terms ("air conditioning cost uk", problem guides) are realistic as **informational** traffic only. UK-wide commercial terms ("air conditioning installers") are not realistic for a single-van business and aren't useful leads.

---

## 8. KPIs

No baselines exist yet (the site was indexed 22 Dec; GA4 isn't installed). Month 1 sets the baseline. Targets are ranges with assumptions, not promises.

| KPI | Source | Leading indicator | Day 30 | Day 90 | Month 6 (assumes steady reviews + content) |
|---|---|---|---|---|---|
| Map-pack position (5 keywords × 4 towns, geo-grid average rank) | Geo-grid tool (agent v2); manual checks until then | GBP views, direction requests | Listed / baseline | Top 10 in 2+ towns | Top 3 in 1–3 smaller towns (Mansfield, Hucknall, Arnold likely first); Nottingham city top 10 |
| Non-brand organic clicks / month | GSC (exclude queries containing "nxtgen") | Non-brand impressions; queries in positions 11–30 | Baseline | Rising impressions on town and service queries | Steady month-on-month growth; set a numeric target after 60 days of data |
| Qualified quotes / month | Hub (quotations + leads, excluding spam and out-of-area), by source | Estimator starts (GA4 `estimator_step_1`) | Baseline | +25–50 % vs baseline (assumption: GBP live, reviews ≥ 15) | Depends on the season; compare May–Aug with the same months next year |
| Cost per quote | (Agency fees + tools + ads) ÷ qualified quotes | — | Not computable until the Hub knows the source | First figure | Falling month-on-month |
| Won revenue | Hub visit outcome £ (G11), by source | Visits booked, close rate | Not computable | First figure | Report monthly by source and town |
| Supporting: Google reviews count and velocity | GBP | Review requests sent (Hub) | 2–5 | 15+ | 30+ |
| Supporting: response time | Hub | % contacted within 2 working hours | Baseline | Median < 2 working hours | Same |

---

## 9. Open questions and items not checked

**Open questions (need Ian):** Q-14 Derby/Long Eaton · Q-15 company details and director · Q-16 GBP · Q-17 hours and emergencies · Q-18 Beeston address on Cylex · Q-19 still-live claims (£0 call-out, 48-hour survey, same/next-day, 7-year warranty add-on) · Q-20 retention and ICO · Q-09 which brands he is accredited for · Q-01 prices for the cost page · quotes/month, close rate, average job value · monthly budget (including whether to run Google Ads or Local Services Ads while organic grows) · whether Chris (from the email request) needs a Hub login, and with which role.

**Open questions (agency):** who controls the GitHub org (to make the repo private) · approve the agent MVP and a monthly tools budget · approve a test submission of each form on production (marked TEST, deleted after).

**Not checked, and why:**
- Google map pack, competitor Google review counts and ratings, and actual google.co.uk rankings: no UK SERP or Places access today.
- Search volumes: no Keyword Planner or GSC history.
- Core Web Vitals field data: PSI quota exhausted; no CrUX for a new origin.
- Live form submissions and email delivery end to end: not approved.
- The live Hub UI (preview behaviour for settings, the role screens): no test login used; reviewed from code only.
- Whether GSC has indexed pages yet: no API access; check in the GSC UI.
- Pen test and dependency vulnerability scan.
- Whether Greenwood Cooling's site content compares (the fetch failed).

---

## The 5 actions to do first, and why

1. **Make the GitHub repo private and remove the client documents from it (today, about 1 hour, agency).** It is the only item that is an active legal and security exposure, and it costs almost nothing to fix.
2. **Create and verify the Google Business Profile with Ian (this week).** The map pack is the primary goal, and without a profile NXTGEN can't appear in it at all. Verification can take days to weeks, so it has to start first.
3. **Put the menu and footer links into the server HTML, and stop advertising Derby and Long Eaton (half a day, agency).** Today the town pages, which are meant to rank, get no links from the rest of the site.
4. **Fix quote attribution and add consent + GA4 (1–1.5 days, agency).** Without them we can't show Ian which work produces quotes and won jobs, so cost per quote and the SEO return can't be measured. The baseline has to start now, before the spring and summer peak.
5. **Collect proof from Ian and put it on the site: F-Gas/REFCOM, insurance, his name and photo, 10 job photos, first reviews (Ian 1 hour + agency 1 day).** This is the biggest gap against every competitor checked. It lifts conversion straight away, and the town pages need it to stop being near-duplicates.

---

*Sources used for competitor and policy notes (fetched 23 Dec 2026):* [midlandaircon.co.uk](https://www.midlandaircon.co.uk/air-conditioning/air-conditioning-nottingham/) · [leejacksonac.co.uk](https://www.leejacksonac.co.uk/) · [greenwoodcooling.co.uk](https://greenwoodcooling.co.uk/) · [rhp-services.co.uk](https://rhp-services.co.uk/air-conditioning/) · [atkinsac.co.uk](https://www.atkinsac.co.uk/) · [calladinehvac.com](https://www.calladinehvac.com/) · [Checkatrade BSM](https://www.checkatrade.com/trades/bsmairconditioning) · [Checkatrade Island HVAC](https://www.checkatrade.com/trades/islandhvacsystemsltd) · [Checkatrade Beeston search](https://www.checkatrade.com/Search/Air-Conditioning/in/Beeston) · [Google: service areas for SABs](https://support.google.com/business/answer/9157481) · [GOV.UK: F-gas company certification](https://www.gov.uk/certification-for-companies-working-on-equipment-containing-f-gas).

---

## Update 23 Dec: done since the plan was written

- **G6 (part):** 9 case studies live on /our-work with photos. Claypole is featured on the home page.
- **G8 (part):** projects link to area pages (PR #32). Newark, Grantham, Hucknall, West Bridgford, Nottingham, Carlton, Arnold and Nottinghamshire now each show at least one real local job. Beeston, Mansfield and Southwell still have none.
- **G3 done** (PR #33): the mega menus are in the server HTML; a footer "Areas we cover" row links every indexable town. Checked live: the homepage HTML links all 10 towns and all 5 services.
- **G4 done** (PRs #33, #34): noindex towns (Derby, Long Eaton) are left out of the nav, footer, /areas grid, nearby links, service pages, `areaServed` schema and the map. Their pages still work (noindex, follow). **Still open:** the /areas intro text says "plus parts of Derbyshire". That's CMS copy, and depends on Q-14.
- **G1 still open:** the repo is still PUBLIC (checked 23 Dec).
- **G5 done** (PR #35): each website lead and quotation records where the visit started (landing page, external referrer, campaign tags), and the server sets a channel. The Hub shows "Came from" on Leads and Quotations, with a filter. Repeat enquiries keep the first touch. Nothing is stored on the device without consent. Use `?utm_source=gbp&utm_medium=organic` on the Google Business Profile website link so Maps enquiries show as "Google Maps listing".
- **G7 built, not switched on** (PR #35): the consent banner and consent-gated GA4 appear only once a GA4 ID is set in Hub → Site settings → SEO. **Before setting it:** create the GA4 property (ideally on Ian's Google account), update /cookie-policy (`nxtgen_consent`; `_ga`/`_ga_<id>` and `nxtgen_first_touch` only after Accept), and add a line to the privacy policy about recording how visitors found the site.
- **G7 ready to switch on:** see [GA4-SETUP.md](GA4-SETUP.md) for the property settings, key events, and the exact cookie-policy and privacy-policy text, in the order to do them.
- **GBP ready to create:** see [GBP-SETUP.md](GBP-SETUP.md) for every field filled from the live site, the tagged website link, photos, the verification video, and a WhatsApp message asking Ian for the 4 things only he can give. Owner account: sales@nxtgenairconltd.com.
- **G11 built** (PR #36, awaiting merge): done visits record won (with price), lost (with reason) or waiting. The Hub's new Sales report shows enquiries → visits → won / value by channel and by postcode district.
- **G7 done (23 Dec):** GA4 `G-0CZF7K5PN3` is live behind the consent banner, and the cookie and privacy policies were updated at the same time. Checked: nothing loads before Accept; after Accept the tag loads and data is sent. GA: retention 14 months, Google signals off, Form interactions and Site search off. Key events: quote_submitted, contact_submitted, callback_submitted, phone_click, whatsapp_click. Search Console linked. The domain has two `google-site-verification` TXT records; keep both.
