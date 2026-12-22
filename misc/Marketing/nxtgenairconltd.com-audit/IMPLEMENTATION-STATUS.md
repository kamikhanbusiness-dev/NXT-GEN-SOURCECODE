# Implementation status: nxtgenairconltd.com audit

Updated 22 Dec 2026. Branch `fix/seo-prelaunch-audit` (not merged; nothing is live yet). Production content changes ship as migration `platform/supabase/migrations/20261222000016_prelaunch_content_fixes.sql`, which CI applies on merge to `main`. The website deploy now waits for the migration.

## Done on the branch

| Audit item | What changed | Where |
|---|---|---|
| Q1 Unbacked claims | Removed: 4.9 rating, 1,500+, 12+ years / 2012, F-Gas/REFCOM/NICEIC/insured, 7-year warranty, finance, payment badges, "family business", team placeholders, stats band. Replacement copy uses only verified facts | Migration, seed (`scripts/content`), snapshot |
| Q2 Placeholder details | Service-area mode (no street, postcode or map pin), placeholder hours removed, empty Google/Facebook links removed, "0115 000 0000" gone, legal name placeholder cleared | Migration, `site-view.ts`, `Footer.tsx`, `DataBlocks.tsx` |
| Q3 Privacy / cookies / terms | `/privacy-policy`, `/cookie-policy` and `/terms` added as Hub-editable built-in pages. Footer, contact form, quote form and chat callback link to them | Migration, `legal-links.tsx` |
| Q4 Business schema | `@graph` with HVACBusiness and WebSite; E.164 phone; address, hours, geo, sameAs and legalName emitted only when real. `areaServed` lists sitemap towns only | `app/layout.tsx` |
| Q5 Titles and descriptions | All 26 rows of `fixes/04` applied (pages, services, areas); "West BridgeFord" fixed | Migration |
| Q6 Quick code fixes | Taller skeleton; mobile-menu contrast; header phone text from 1440px; `/#reviews` link removed; `/blog` noindex and out of the nav | `PageFallback.tsx`, `Header.tsx`, migration |
| S2 Streaming / soft 404 | Proxy returns a real 404 for unknown URLs (fails open if the API is down). Service, area and project pages render without the outer Suspense: H1 inside `<main>`, CLS 0.000 (was 0.30). FAQ answers in the HTML (`forceMount`) | `proxy.ts`, `app/{services,areas,our-work}/[slug]` |
| S8 Company details | New Hub fields (company number, registered office); the footer shows them once both are filled in | shared-types, admin `SiteSettingsPage.tsx`, `Footer.tsx` |
| Technical #5 Sitemap | `lastModified` comes from each row's real edit time; noindex services and areas are left out | backend `public-cms.queries.ts`, `kysely-public-content.reader.ts` |
| Visual V6–V8 | Tablet hero buttons wrap; 320px H1 and detail hero fit; chat button kept off the quote price bar until `lg` | `HeroBlocks.tsx`, `DetailHero.tsx`, `ChatWidget.tsx` |
| Q-14 | Derby and Long Eaton set to noindex (out of the sitemap and schema) until Ian confirms | Migration |
| Strategy fixes | "Heat pump supplier" dropped; Grantham/Newark/Southwell marked confirmed; 12 area pages | `platform/docs/SEO-STRATEGY.md` |
| Q8 Questions for Ian | Draft message in `fixes/06-message-to-ian.md`; Q-15 to Q-20 added to `client-brain/open-questions.md` | |

Also fixed: the footer map labelled Loughborough (not covered), now Southwell. The snapshot script was missing projects. Rich-text pages ignored their narrow width.

## Verified (local: Postgres 17 + API + production build of the website)

- Migration applied to a database seeded with the old content, then run a second time: no changes on the second run (idempotent).
- Backend: 49 unit tests and 42 e2e tests pass. Typecheck, lint and Prettier pass across the workspace. Shared-types and admin tests pass.
- Every sitemap URL returns 200 (25 in the local test; production also has the published loft project, so 26). `/areas/xyz`, `/services/xyz`, `/our-work/xyz`, `/blog/xyz`, `/does-not-exist`, `/Services`, `/llms.txt`, `/favicon.ico` return 404.
- None of the flagged strings appear on 12 sampled pages. `/blog` and `/areas/derby` have `noindex`.
- CLS 0.000 on `/services/installation` and `/areas/mansfield` (Playwright, 412px). Header phone link fits at 1280 and 1366.

## Still open (needs Ian or accounts)

- Q7 launch: set `NXTGEN_ALLOW_INDEXING=true` on Vercel only after this branch is merged and live. Then Search Console, the sitemap and Bing.
- S1 Google Business Profile, S7 citations, S9 GA4 (needs a consent banner, as the cookie policy says).
- S3–S5 real proof: photos, Ian's name on /about, rewrites of the service and area pages. These depend on the answers in `fixes/06`.
- Q-19 claims still live: "£0 call-out fees", "48-hour surveys", "same or next-day call-outs", the "Extended 7-year warranty" estimator add-on, "Built on recommendations".
- The privacy policy's retention periods and ICO registration need Ian's confirmation (Q-20). Not legal advice.
