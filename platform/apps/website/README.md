# NXTGEN Air Conditioning — website prototype

Clickable design prototype of a Nottingham air conditioning website, used to show the client the look, page structure and quote estimator before the full build. Layout and section flow are inspired by kjgroup.uk/air-con. All copy and components are original.

> **Prototype status:** every page and interaction works in the browser, but **forms do not send anything**. Submissions are simulated (loading → success). No emails, database or API routes yet.

## Run it

This app is part of the `platform/` pnpm workspace. From `platform/`:

```bash
pnpm install
pnpm --filter "@nxtgen/website..." build   # once: builds the shared packages it imports
pnpm dev:website                           # http://localhost:3000
# production preview
pnpm --filter @nxtgen/website build && pnpm --filter @nxtgen/website start
```

Requires Node 22.12+ and pnpm 10 (`corepack enable`). Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript and Tailwind CSS v4. No other runtime dependencies.

## Design & interaction

The design language follows kjgroup.uk, using the NXTGEN brand and original copy and illustrations:

- **Floating header:** a white logo pill overlapping a navy pill bar, a red quick-links tab (hides on scroll), mega-menu dropdowns for *Air Con* and *Service Areas*, and a "Call Us Today" block.
- **Home hero:** a sky background with drifting clouds, a large headline, three pill CTAs, and an illustrated Nottingham street scene (`src/components/illustrations/Skyline.tsx`).
- **Alternating text and illustration sections**, a bright-blue "Why choose us" card grid, a quiz-style room-size picker, animated stat counters, a review carousel and an FAQ accordion.
- **Footer:** a dark footer with a red contact block and an animated coverage map, link columns, payment badges and a blue legal bar.
- **Scroll animations:** add `data-reveal="up | pop | left | right | zoom"` to any element; stagger with `style={revealDelay(ms)}`.
- **Interactive pieces:** the chat bubble with a callback form, count-up stats, swipeable reviews, the rotating red message strip on the quote page, and hover lifts on cards and buttons. All respect reduced-motion settings.
- **Photos:** illustrated scenes stand in for photos (`src/components/illustrations/Scenes.tsx`). Swap any `<Scene />` for a `next/image` photo once the client supplies one.

## UI components (shadcn/ui)

Buttons, cards, inputs, labels, textareas, checkboxes, badges and accordions are [shadcn/ui](https://ui.shadcn.com) components in `src/components/ui/` (Radix-based, `components.json` holds the config). They're themed to the brand through the CSS variables in the `:root` block of `src/app/globals.css` (`--primary` = red, `--secondary` = blue, `--ring` = sky blue, `--radius`). The Button variants are customised in `src/components/ui/button.tsx`. Add more with `npx shadcn@latest add <component>`.

## Pages

| Route | What it shows |
| --- | --- |
| `/` | Hero with quick-start estimate card, trust stats, benefits, services, process, brands, reviews, coverage map, FAQ, CTA |
| `/services` | Installation, servicing, repairs, domestic, commercial, heat pumps: each with benefits and a CTA |
| `/areas` | Nottingham and surrounding towns with local copy and postcodes |
| `/about` | Story, values, team placeholders, accreditations |
| `/contact` | Contact details, opening hours, validated contact form (simulated send) |
| `/blog` | Advice article cards (placeholders) |
| `/get-a-quote` | 4-step estimator with live price panel |

## The quote estimator

1. **Property:** home or business, building type, size.
2. **Rooms:** add or remove rooms, length × width × ceiling height (metres/feet toggle converts existing values), insulation, sun exposure and occupants. Floor area, cooling load (kW and BTU/h) and a suggested unit size are calculated live for each room.
3. **Options:** system type, new or replacement, pipe run, outdoor unit position, floor level, electrics, add-ons.
4. **Contact details** and preferred callback time.

The price range updates as you type: a sticky sidebar on desktop, an expandable bottom bar on mobile. A clear "indicative estimate" disclaimer is always shown. Each step validates inline before moving on.

### Editing prices

Prices, labels, multipliers and sizing rules are edited in the **admin portal → Catalogue → Quote estimator** and stored in the database (`quote_estimator`). The page reads them through the API (`getQuotePricing()` in `src/lib/cms/queries.ts`), validates them against `quoteEstimatorSchema` and passes them to the wizard through `PricingProvider`. Every price is a `[min, max]` range, and the estimate adds up the mins and the maxes separately.

`src/config/pricing.ts` is the **fallback** (used when the API is down or returns invalid data) and defines the option keys, which are stored with each submission and must not change. The maths is in `src/lib/quote/calc.ts`, which contains no hard-coded numbers.

## Editing content

Everything visitors read comes from the admin portal (platform/apps/admin-portal) through the API. Nothing needs a code change:

| What | Admin portal |
| --- | --- |
| Page content (blocks, SEO), new pages | Website → Pages |
| Blog | Website → Blog |
| Photos | Website → Media library |
| Header, quick-links bar and footer links | Website → Menus |
| Business details, phone, address, hours, rating, socials, SEO defaults, announcement bar | Website → Site settings |
| Quote page hero, ticker, header drop-down cards and facts, footer payment badges and small print, chat line | Website → Site settings → Website copy |
| Old URLs | Website → Redirects |
| Services and “from” prices, areas, reviews, testimonials, FAQs, statistics | Catalogue / Social proof |
| Quote wizard prices | Catalogue → Quote estimator |

Changes go live within about 10 seconds: the API notices the content revision change and calls `/api/revalidate` (needs `NXTGEN_REVALIDATE_SECRET` here to equal `LANDING_REVALIDATE_SECRET` in the API). If the API is unreachable the site renders `src/content/cms-snapshot.json`; refresh it with `pnpm content:snapshot` in `platform/`.

Still in code: brand colours (`@theme` in `src/app/globals.css`), the logo (`src/components/ui/Logo.tsx`, original in `public/brand/`) and the favicon (`src/app/icon.svg`).

## Illustrations

Page blocks can use artwork from the illustration library (admin: block → Picture → **Illustration library**). The files live in `public/illustrations/` with a `manifest.json` the admin portal reads.

To add illustrations:

1. Download SVGs **by hand** from a source whose licence allows commercial use without credit:
   - [unDraw](https://undraw.co/illustrations) (its licence does not allow scripted downloading, so download in the browser)
   - [Open Doodles](https://opendoodles.com), [Open Peeps](https://www.openpeeps.com), [Humaaans](https://www.humaaans.com) (CC0)
   - [ManyPixels](https://www.manypixels.co/gallery) (free, no credit)

   Not suitable: Storyset (free use requires credit) and Blush (SVG export is paid).
2. Save them in `illustrations-inbox/`, in a folder per source (`undraw/`, `opendoodles/`, `openpeeps/`, `humaaans/`, `manypixels/`). Name each file the way it should appear in the picker, e.g. `engineer-fixing-unit.svg`.
3. Run `pnpm illustrations` (in this folder). Each file is sanitised (scripts, event handlers, external references removed), made responsive, and unDraw/ManyPixels accents are recoloured to the brand blue (`BRAND_COLOR`, default `#3592cf`). The inbox is emptied and the manifest updated.
4. Commit `public/illustrations/` and deploy the website.

`pnpm illustrations --list` shows the library; `--remove <name>` deletes one.

## Already in place

- Responsive, mobile-first layout with large tap targets, a sticky header and a mobile call/quote bar.
- Accessibility: skip link, semantic landmarks, labelled fields with `aria-invalid` and `aria-describedby`, radio and checkbox cards using real inputs, focus management between wizard steps, and full support for reduced-motion settings.
- SEO: per-page metadata, LocalBusiness (HVACBusiness) and FAQPage JSON-LD.

## To do for production

- API route(s) for the quote and contact forms: validate on the server, **recompute the estimate server-side**, then store and email it (e.g. Resend or Postmark) to both the business and the customer.
- Spam protection (honeypot fields are already in the forms; add rate limiting or a captcha).
- Real logo, photos, copy, reviews and legal pages (privacy, terms).
- `NEXT_PUBLIC_SITE_URL` env var, `sitemap.ts`, `robots.ts`, Open Graph image, analytics.
- Individual area pages and blog posts.
