# NXTGEN website: architecture

Last updated: 2026-11-26 (kick-off session). Owner: `nxtgen-dev`.

This doc describes **what exists today** (the prototype) and the **proposed target architecture** for the Phase 1 build. Everything under "Target" is `proposed` until approved; see `DECISIONS.md` for the reasoning behind each choice.

---

## 1. Current state (prototype, audited 2026-11-26)

### Stack

| Layer | What | Notes |
|---|---|---|
| Framework | Next.js **16.4.1** (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) | 16.4.1 has 3 moderate advisories (fixed in 16.4.6). See D-009 |
| UI | React 19.3, TypeScript (strict), Tailwind CSS v4 via `@tailwindcss/turbopack`, shadcn/ui (Radix) in `src/components/ui/` | `cn` helper comes from the `cn` package (shadcn's clsx + tailwind-merge replacement) |
| Hosting | Render, service `nxtgen-aircon-website` (`render.yaml` at repo root). See D-017 | Free plan for the first month |
| Backend | **None.** No API routes, Server Actions, database, email or auth | |
| Analytics | None | |

### Folder map

```
platform/apps/website/
  src/app/            routes: / /services /areas /about /contact /blog /get-a-quote, not-found, icon.svg
  src/components/
    forms/            ContactForm, shared Field/Checkbox/validators (fields.tsx)
    quote/            QuoteWizard (4 steps, 661 lines), RoomCard, OptionCards, PriceSummary
    home/             Hero, sections (features, services cards, process, reviews, FAQ, CTA)
    layout/           Header (mega menus), Footer, RevealObserver
    interactive/      ChatWidget (callback form), CountUp, ReviewSlider, Ticker
    illustrations/    SVG scenes standing in for photos; Skyline; CoverageMap
    ui/               shadcn components + Icon, Logo, primitives
  src/config/         site.ts (business details), pricing.ts (estimator rates), areas.ts (service areas)
  src/content/        index.ts (services, testimonials, features, FAQs, brands, blog cards)
  src/lib/quote/      calc.ts (pure estimate maths, no hard-coded numbers)
  public/brand/       logo-stacked.jpg  (plus a duplicate folder "public/brand copy/")
```

### How things work today

- **Content and config.** All business data is static TypeScript: `config/site.ts`, `config/pricing.ts`, `config/areas.ts`, `content/index.ts`. Components import them directly. All pages prerender as static HTML except `/get-a-quote`, which is a partial prerender because it reads `searchParams` (`?size=` preset) inside `<Suspense>`.
- **Estimator.** `QuoteWizard` (client component) keeps all state in `useState` and calls `calculateEstimate()` from `lib/quote/calc.ts` on every change. `calc.ts` imports `pricingConfig` **statically**, so it cannot yet take prices from a database. Every rate is a `[min, max]` range; totals are rounded to £50.
- **Forms.** Three forms, all simulated with `simulateSubmit()` (a 1.2s timeout): contact form, quote wizard step 4, chat-widget callback. Nothing leaves the browser. Validation is client-side only. The quote "reference" is generated in the browser with `Math.random()`. The contact form has a honeypot `<input>` that is never read.
- **SEO.** Static `metadata` per page, `metadataBase` from `NEXT_PUBLIC_SITE_URL`, HVACBusiness JSON-LD in the root layout (includes an `aggregateRating` of 4.9 from 214 reviews, which is placeholder data), FAQPage JSON-LD on the home page. No `sitemap.ts`, `robots.ts`, OG image, per-area or per-service pages.

### Placeholder data still in the prototype

| Where | Placeholder |
|---|---|
| `config/site.ts` | phone `0115 000 0000`, email `sales@nxtgenairconltd.com` (was a made-up domain; fixed 26 Nov), address "Unit 1, Example Business Park", legal name, opening hours, founded 2012, 12 years, "1,500+" installs, rating 4.9/214, accreditations (F-Gas, REFCOM, NICEIC), social links to bare domains |
| `content/index.ts` | all 5 testimonials, brands list (7 brands, not the 4 agreed), 6 blog cards (no article pages), `from` prices, service copy incl. the `heat-pumps` service, "7-year warranty" and "finance" claims |
| `config/areas.ts` | 9 areas with invented copy (awaiting client list, Q-05) |
| `app/about/page.tsx` | team members and company story |
| `components/layout/Footer.tsx` | Terms, Privacy and Cookie links all point to `/contact`; VISA/Mastercard/PayPal/Finance badges; "Price Promise" link |
| `components/illustrations/Scenes.tsx` | illustrations in place of every photo |

### Gaps against Phase 1 scope

| Scope item (quote) | Status |
|---|---|
| Pages, responsive layout | Mostly there; content is placeholder |
| Quote + contact forms that save and email | Missing: no backend at all |
| Admin (prices, services, reviews; see enquiries; secure login) | Missing |
| Page per area and per service | Missing (only `/areas` and `/services` with `#anchors`; `areas.ts` comment wrongly says `/areas/[slug]` exists) |
| Logo, photos, text, privacy and cookie pages | Logo is an SVG redraw; no photos; no privacy/cookie pages |
| Google Analytics + Search Console, call/enquiry tracking | Missing; no consent banner |
| Testing, launch, handover | Not started |

### Code quality notes and risks

1. **Security patch due.** `next@16.4.1` is affected by advisories fixed in 16.4.6 (cache leak across root params, SVG bypass in image optimisation). `npm audit --omit=dev` lists 14 issues, most pulled in because the **`shadcn` CLI is a runtime dependency** (it brings hono, MCP SDK, body-parser, undici, zod 3, etc.). It belongs in `devDependencies` or should be invoked with `npx`. Next's own build also prints an upgrade warning (on the first run it stopped the build with exit 1; a rerun passed).
2. **The estimate is computed only on the client.** When the backend is added, the server must recompute from the submitted inputs (the `calc.ts` header comment already assumes this).
3. **`calc.ts` is coupled to static config.** It must accept the pricing config as an argument before prices can come from the admin.
4. **No minimum price floor.** The cheapest wall-split estimate is about £1,400 (2.0 kW: £650 + £750), below the requested £1,600 (R-02 / Q-01).
5. **Unverified trust claims** (rating, review count, installs, accreditations, warranty, finance, payment badges) are published as fact and in JSON-LD. They must be confirmed or removed before launch (misleading-claims and Google structured-data policy risk).
6. **Hygiene.** `.gitignore` has `.env*`, which would also ignore `.env.example` (needs `!.env.example`). Duplicate `public/brand copy/` folder is tracked. `QuoteWizard.tsx` is 661 lines: workable, but the server-action wiring should go in a separate hook/module rather than growing it.
7. **Legal links go to `/contact`.** Consent checkboxes link to a privacy policy that doesn't exist yet.

Positives: clean config/content separation, pure and well-commented estimate maths, good accessibility (labels, `aria-invalid`, focus management, reduced motion), strict TypeScript, lint clean.

### Baseline checks (2026-11-26)

- `npm run lint`: pass, 0 problems.
- `npm run build`: compiles, type-checks and prerenders 10 routes. First run exited 1 from Next's security-upgrade guard after page generation; a rerun exited 0 with a warning. Treat it as pass with a pending security patch.

---

## 2. Target architecture

Content, enquiries, pricing, admin and auth live in the **NXTGEN platform** (`platform/`, D-016): a NestJS API on Supabase Postgres + Auth, and a Vite admin portal. This site reads content from the API and posts forms to it. Everything is hosted on **Render** (D-017).

```
 Browser ──► nxtgen-aircon-website  (Render web service, Next.js 16)
              │  pages: static shell + cached API content, saved snapshot if the API is down
              │  /api/revalidate: called by the API when content changes
              └──► nxt-gen  (Render web service, NestJS API) ──► Supabase Postgres + Auth + Storage
 Admin ─────► nxtgen-aircon-admin  (Render static site, Vite SPA) ──► nxt-gen
```

### Hosting (D-017)

| Service | Render type | Plan |
|---|---|---|
| `nxtgen-aircon-website` (this app) | Web service, Node 22, built from `platform/` with `pnpm --filter "@nxtgen/website..." build` | Free for the first month, then Starter |
| `nxt-gen` (API) | Web service, created in the dashboard | Free for the first month, then Starter |
| `nxtgen-aircon-admin` | Static site | Free |

Free web services sleep after 15 minutes idle (~30-60 s cold start). Search indexing stays off (`NXTGEN_ALLOW_INDEXING=false`) until the real domain points here. Production deploys from `main`.

### Environment variables

See `.env.example`. Set them on the Render service (`render.yaml` holds the non-secret ones).

| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | canonical URL, sitemap, Open Graph |
| `NXTGEN_API_URL` / `NEXT_PUBLIC_NXTGEN_API_URL` | API base URL (server / browser) |
| `NEXT_PUBLIC_MEDIA_URL` | Supabase project URL for uploaded images |
| `NXTGEN_ALLOW_INDEXING` | `false` blocks indexing in robots.txt |
| `NXTGEN_REVALIDATE_SECRET` | shared secret for `/api/revalidate` (= `LANDING_REVALIDATE_SECRET` on the API) |

### Email (D-005)

**Resend**, free tier (3,000 emails/month, 100/day, which covers a local trades site). Sends from the client's own domain (e.g. `enquiries@<domain>`), which needs SPF/DKIM/DMARC DNS records. Two emails per enquiry:
- **To the business** (`ENQUIRY_NOTIFY_TO`): all details, estimate breakdown, reference, link to the admin record. `Reply-To` is set to the customer.
- **To the customer**: confirmation, reference, indicative range with the disclaimer, phone number, what happens next.

Emails are sent in `after()` once the enquiry is **saved**, so an email outage never loses a lead. Send status is recorded on the enquiry and shown in admin.

### Form handling and spam protection (D-006)

- **Server Actions** for quote, contact and callback forms (built-in Origin/Host CSRF check, 1 MB body cap). Client components call them with `useActionState`, keeping today's inline errors.
- **zod schemas** shared by client and server (`src/lib/validation/`). The server is the authority.
- **Spam layers:** (1) a honeypot field that the server checks (silently "succeed" without saving); (2) a time trap: a signed timestamp in a hidden field, rejecting submissions faster than ~3s; (3) a rate limit in Postgres of about 5 per hour per salted IP hash per form. A **Cloudflare Turnstile** (free) check is held in reserve if spam appears after launch.
- **Data minimisation:** collect only the fields already on the forms. Consent checkbox time recorded. Retention: delete enquiries after an agreed period (proposed 24 months) via an admin action. To be stated on the privacy page.

### Analytics and consent (D-008)

- **GA4**, property owned by the client's Google account, developer added as an editor. **Search Console** verified by DNS TXT record.
- A small first-party **cookie banner** (Accept / Reject, equal prominence, "Cookie settings" link in footer). GA's script is **not loaded at all** until the visitor accepts (strictest reading of PECR). Google Consent Mode v2 defaults are set to `denied` in any case. Choice is stored in a first-party cookie for 6 months.
- **Conversions:** `phone_click` (all `tel:` links, via one delegated listener), `generate_lead` (quote, contact and callback success, with `form_type`), `estimate_started` and `estimate_step` for funnel insight. Marked as key events in GA4.

### SEO routes (target)

`/services/[slug]`, `/areas/[slug]` (static params from config/DB), `sitemap.ts`, `robots.ts` (disallow `/admin`), `opengraph-image`, canonical URLs, JSON-LD: HVACBusiness (no `aggregateRating` unless backed by real, on-page reviews), `Service` per service page, `BreadcrumbList`, FAQPage.
