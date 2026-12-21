# Engineering decisions (ADR log)

Status: `proposed` (awaiting developer approval) · `accepted` · `rejected` · `superseded`.
Constraints applied throughout: £30/month hosting fee billed to the client, non-technical owner, one developer, launch before January 2027, Phase 1 scope per the quote of 2026-10-15.

Client-side decisions (scope, content, payments) live in `Client-docs/client-brain/decisions.md`. This file is engineering only.

---

## D-001 Hosting
- **Date:** 2026-11-26 · **Status:** superseded by D-017 (Render).

## D-002 Database
- **Date:** 2026-11-26 · **Status:** superseded by D-016 (Supabase Postgres via the platform API).

## D-003 New dependencies: Drizzle ORM + drizzle-kit, zod, better-auth, resend
- **Date:** 2026-11-26 · **Status:** proposed
- **Options:** Prisma (heavier client and engine, slower cold starts) vs **Drizzle** (thin, SQL-like, migrations as SQL files) vs raw `postgres` driver (no typed schema).
- **Recommendation:** `drizzle-orm` + `@neondatabase/serverless` (runtime), `drizzle-kit` (dev), `zod` v4 (latest; the zod 3 pulled in transitively by the shadcn CLI has an advisory), `better-auth` (D-004), `resend` (D-005). Optional later: `vitest` (dev) for unit tests of `calc.ts` and the zod schemas.
- **Why:** each is the smallest well-maintained option for its job, and none has a running cost.

## D-004 Admin authentication: Better Auth, email + password, sign-up disabled
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-07
- **Options:**
  1. **Better Auth** (library, sessions in our Postgres via the Drizzle adapter). Rate-limited sign-in, password reset by email, no vendor fees.
  2. Auth.js magic link only: no password, but login depends on email deliverability every time, and Auth.js v5 has been slow-moving.
  3. Clerk: hosted, polished, free tier, but adds a vendor and an account for a 2-user admin.
  4. HTTP basic auth via `proxy.ts`: trivial, but no logout, no reset, shared password. Not "secure login" in a meaningful sense.
- **Recommendation:** Option 1, with two accounts (Ian and the developer) created by script, `ADMIN_EMAILS` allowlist, strong-password rule. Optional TOTP 2FA for the developer account.
- **Enforcement:** `proxy.ts` does an optimistic redirect only. Every admin page and **every admin Server Action** verifies the session server-side (per the Next 16 data-security guide). Session reads sit behind `<Suspense>` (Cache Components requirement).
- **Why:** proper sessions and reset at £0, and the data stays in the client's database.

## D-005 Transactional email: Resend from the client's domain
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-06
- **Options:**
  1. **Resend** free: 3,000/month, 100/day, simple API, good deliverability, domain verification by DNS.
  2. Postmark: best deliverability, but the free tier is only 100/month, then ~$15/month.
  3. Amazon SES: pennies, but IAM setup, sandbox exit request and bounce handling. Too much ops.
  4. SMTP through the client's own mailbox (Microsoft 365 / Google Workspace): free, but app-password and OAuth friction and fragile auth changes.
- **Recommendation:** Option 1, sending from `enquiries@<client domain>` with SPF, DKIM and DMARC. Business notification goes to `ENQUIRY_NOTIFY_TO` (pending Q-04) with `Reply-To` set to the customer.
- **Dependency:** someone must be able to add DNS records on the client's domain. Needs confirming (see proposed questions in the session report).
- **Why:** free at this volume and the least setup.

## D-006 Form handling and spam protection
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-06
- **Options:** Route Handlers (`/api/quote`) vs **Server Actions**. For spam: honeypot only; honeypot + time trap + rate limit; reCAPTCHA (cookies, so needs consent); Cloudflare Turnstile (free, privacy-friendly).
- **Recommendation:**
  - Server Actions with `useActionState`, shared zod schemas, server-side recompute of the estimate, server-generated reference.
  - Save first, then send both emails inside `after()`. Email status is stored on the enquiry.
  - Spam: server-checked honeypot + signed time trap + Postgres rate limit (salted IP hash, ~5/hour/form). Turnstile only if spam gets through after launch.
- **Why:** Server Actions give built-in CSRF (Origin/Host) checks, progressive enhancement and less code than a separate API. Invisible layers keep conversion friction at zero.

## D-007 Admin-editable content model and caching
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-02, R-07, R-10
- **Options:**
  1. **DB tables seeded from today's static config.** Reads cached with `'use cache'` + `cacheLife('max')` + `cacheTag`, and admin actions call `updateTag()`.
  2. Admin commits JSON to git and triggers a redeploy: no DB for content, but slow (minutes), needs a GitHub token, and fragile.
  3. Headless CMS (Sanity / Contentful free tiers): powerful, but another login for Ian and over-scoped for 3 content types.
- **Recommendation:** Option 1. Pricing is stored as versioned JSON documents validated against a zod schema mirroring `pricingConfig`. Enquiries reference the version used. `calc.ts` is refactored to take the pricing as an argument. Admin edits a friendly form (from-prices, minimum install price, unit prices, extras), not raw JSON.
- **Scope line:** admin edits prices, services and reviews only. Areas, site details, FAQs and brands remain in git config (changes go through the maintenance hour). Admin photo upload is out of scope.
- **Why:** pages stay static-fast, edits appear instantly, and there's only one data store.

## D-008 Analytics and cookie consent
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-13
- **Options:** paid CMP (Cookiebot / CookieYes, free tiers limited and branding) vs **own lightweight banner** vs cookieless analytics only (e.g. Plausible; not what the quote promises).
- **Recommendation:** own banner (Accept / Reject equal weight, settings link in the footer). The GA4 script is not loaded until accepted. Consent Mode v2 defaults to denied. Events: `phone_click`, `generate_lead` (`form_type`), `estimate_started`, `estimate_step`. GA4 and Search Console are owned by the client's Google account, with the developer as editor.
- **Why:** compliant with UK PECR/GDPR, £0, and only ~1 file of client JS.

## D-009 Dependency hygiene: patch Next.js, move the shadcn CLI out of runtime deps
- **Date:** 2026-11-26 · **Status:** proposed (do in M1; it's a config/package change, so it needs approval)
- **Finding:** `next@16.4.1` is affected by 3 moderate advisories (fixed in **16.4.6**). `npm audit --omit=dev` reports 14 vulnerable packages, mostly transitive from `shadcn` (CLI) being in `dependencies`.
- **Options:** (a) bump `next` + `eslint-config-next` to 16.4.6+ and move `shadcn` to `devDependencies`; (b) bump only `next`; (c) defer to M3.
- **Recommendation:** (a) on its own branch in M1, then lint + build + smoke-test all routes. Patch-level upgrade, low risk.
- **Note:** Next's build output suggested running an automated `next upgrade --agent=security` command. This session did not run it (planning only). Use a normal reviewed `npm install next@16.4.x eslint-config-next@16.4.x` instead.

## D-010 Backups
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-08
- **Options:** rely on Neon's built-in restore window only; **nightly `pg_dump` via a GitHub Actions cron** to an encrypted artifact (retained 30 days) or a private repo; paid backup service.
- **Recommendation:** Neon restore window + a nightly GitHub Actions dump (encrypted with `age`, 30-day retention). Restore tested once before launch.
- **Why:** hosting promises backups. This costs £0 and is independent of Neon.

## D-011 Photos and images
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-04
- **Recommendation:** client photos are optimised once (resize to max ~2000px, strip EXIF/GPS, which matters for customers' home locations) and committed to `public/work/`, rendered with `next/image`. A reusable `<Photo>` slot falls back to the existing illustration when no photo is set, so content can arrive late without layout changes. Admin photo management is out of scope (change request).

## D-012 Area and service pages
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-12
- **Recommendation:** `/services/[slug]` (from DB, D-007) and `/areas/[slug]` (from `config/areas.ts`), each with `generateStaticParams` (at least one entry, a Cache Components rule), `generateMetadata`, unique copy, `Service` / `BreadcrumbList` JSON-LD, internal links service ↔ area. `sitemap.ts` + `robots.ts` generated from the same sources. Existing `#anchor` links are redirected or updated. Service × area combination pages (e.g. "AC installation in Beeston") are **not** in Phase 1; they suit the SEO retainer's "2 area pages per month".

## D-013 Blog / "Advice" section at launch
- **Date:** 2026-11-26 · **Status:** proposed (needs developer + client view)
- **Finding:** 6 placeholder article cards with no article pages; one is about heat pumps (R-01).
- **Options:** (a) hide `/blog` and the nav link until real articles exist (Phase 2 SEO writes 2/month); (b) launch with 1–2 real articles; (c) keep cards as "coming soon".
- **Recommendation:** (a). Thin or empty pages hurt SEO and credibility. Article writing is in the SEO retainer, not the build.

## D-014 Chat-widget callback form
- **Date:** 2026-11-26 · **Status:** proposed
- **Finding:** a third, simulated form (name + phone) that isn't itemised in the quote but is a lead source (R-06).
- **Options:** wire it into the same enquiry pipeline as `type: "callback"` (small extra effort) vs remove it.
- **Recommendation:** wire it in M3. It reuses the contact pipeline at almost no cost and supports lead generation.

## D-015 Minimum-price mechanism (values pending Q-01)
- **Date:** 2026-11-26 · **Status:** proposed · **Covers:** R-02
- **Recommendation:** add `minimumInstallPrice` to the pricing config (estimate range floored to it) and keep per-service `from` prices in data. Ship the mechanism in M1 with **current values unchanged** until Q-01 is answered. Don't guess which services the £1,600 applies to.

## D-016 Full admin platform (supersedes D-002 and D-004 for the platform)
- **Date:** 2026-11-27 · **Status:** accepted (developer direction: "dev mode, build the best system", agreed-scope cost is not a constraint)
- **What:** a separate monorepo at `platform/`: NestJS API (Clean Architecture) + Supabase Postgres/Auth + Vite admin portal + typed OpenAPI client. It covers all 12 modules (incl. bookings, leads and the form designer, which the 2026-10-15 quote did not cover).
- **Details:** `platform/docs/adr/ADR-001-platform-architecture.md`, `platform/docs/ARCHITECTURE.md`, `platform/docs/BUSINESS-RULES.md`.
- **Impact on nxt-gen:** none yet. The site still uses static content. Next step: switch `nxt-gen` to `@nxtgen/landing-page-contract` (see `platform/README.md`). Client-facing scope/pricing is unchanged until the developer decides otherwise. Flag it to the client-liaison before presenting any of these extra features to the client.

## D-017 Host everything on Render (supersedes D-001)
- **Date:** 2026-12-02 · **Status:** accepted (developer decision)
- **What:** API (`nxt-gen`), admin portal (`nxtgen-aircon-admin`, static site) and this website (`nxtgen-aircon-website`) all run on Render, defined in `render.yaml` except the hand-made API service.
- **Plan:** free tier for the first month (services sleep after 15 min idle, ~30-60 s cold start; search indexing off). When the client pays, move the API and website to Render **Starter** and point the real domain at the website.

## D-018 Website moves into the platform monorepo
- **Date:** 2026-12-02 · **Status:** accepted (developer decision)
- **What:** `nxt-gen/` → `platform/apps/website` (`@nxtgen/website`), a pnpm workspace app. It imports `@nxtgen/landing-page-contract` as a workspace package; the vendored client, `pnpm contract:sync` and the standalone contract build are gone. npm/package-lock replaced by the workspace's pnpm lockfile.
- **Why:** one install, one lockfile, one CI pipeline; API contract changes fail the website's type-check immediately instead of needing a manual sync.
- **Kept separate on purpose:** the website keeps its own ESLint config (eslint-config-next) and code style, so it is excluded from the platform Prettier/ESLint configs and linted with `pnpm --filter @nxtgen/website lint` (part of `pnpm lint`).

## D-019 Website on Vercel, API in Frankfurt, database in London (supersedes D-017 for the website)
- **Date:** 2026-12-21 · **Status:** accepted (developer decision) · runbook: `platform/docs/HOSTING-MIGRATION-RUNBOOK.md`
- **Why:** on Render Free the website and API sleep after 15 min, so visitors and Googlebot get Render's "waking up" screen and a cold API took 59 s to answer; the Supabase database is in Sydney, far from the API and from customers in Nottingham.
- **What:** website on Vercel (`vercel.json`, functions in London `lhr1`), deployed by CI with the Vercel CLI; admin hub also on Vercel as a static site (`apps/admin-portal/vercel.json`, same CI job); API on Render Starter in Frankfurt (`nxtgen-aircon-api` in `render.yaml`); new Supabase project in London. About $7/month.
- **API stays off Vercel:** its outbox worker polls every 5 s and it keeps rate limits and cache in memory; Vercel functions only run per request (Hobby cron: once a day), so quote emails would be delayed and limits would not hold.
- **Options considered:** both on Render Starter in Frankfurt (~$14/mo: no edge cache, single region); Vercel Pro + Supabase Pro (~$52/mo: above the £30/month hosting fee for now).
- **Trade-off:** Vercel **Hobby** (developer's personal account) is meant for non-commercial use. Accepted for now; move the project to Vercel Pro when the client pays. Supabase Free has no downloadable backups, covered by the nightly encrypted `db-backup` workflow.
