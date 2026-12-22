# Visual, mobile and above-the-fold findings: nxtgenairconltd.com

Playwright/Chromium with sandbox, 2026-12-22, live site, 4 pages at 375x812, 320x568, 768x1024, 1366x768, 1920x1080; extra header checks at 1280/1366/1440. Lab only. Widths 1024-1279 not checked. Pages were loaded a few seconds apart; each load fetched its own assets normally. No forms submitted.

Suggested Images score: **55/100**

## Findings

### V1 [Critical] Trust claims on the site look like placeholder or unverified copy
- Evidence: Home, /about and /services raw HTML say 'Rated 4.9 out of 5 by hundreds of happy homeowners and businesses' although the audit context records 0 reviews. Home also shows '12+' years' experience, '1,500+' systems installed (/about too), and 'F-Gas, REFCOM and NICEIC accredited, and fully insured'. F-Gas is open question Q-13.
- Fix: Before indexing is switched on, remove or replace each claim in Hub with only what the owner can evidence. Publishing invented review ratings is a legal risk in the UK (DMCC Act 2024). TO CONFIRM: review count and rating, years, install count, F-Gas, REFCOM, NICEIC, insurance.
- Screenshot: screenshots/home_mobile.png

### V2 [High] Mobile menu: 'AIR CON' and 'SERVICE AREAS' are almost invisible
- Evidence: Computed text colour rgb(28,32,51) on the navy-950 menu, about 1.2:1 contrast (WCAG 1.4.3 needs 4.5:1). These are the routes to the service and area pages on phones.
- Fix: platform/apps/website/src/components/layout/Header.tsx:388: add text-white to the AccordionTrigger className.
- Screenshot: screenshots/verify_menu_375.png

### V3 [High] Header phone number is clipped at 1280px and 1366px wide
- Evidence: The 'Call Us Today' block spans x=1199 to 1386 at both widths: 106px off-screen at 1280, 20px at 1366. Fits at 1440 and above.
- Fix: platform/apps/website/src/components/layout/Header.tsx:182: change xl:block to min-[1440px]:block (icon-only call link below that), or tighten the nav spacing at xl.
- Screenshot: screenshots/verify_header_1280.png

### V4 [High] Placeholder address is visible in the footer
- Evidence: 'Unit 1, Example Business Park, NG1 1AA' renders on the live site. The business is a service-area business with no premises.
- Fix: Hub -> business settings: remove street and postcode; show Nottingham / Nottinghamshire only. TO CONFIRM opening hours, which also look like placeholders.
- Screenshot: screenshots/home_mobile.png

### V5 [High] Almost no real photography
- Evidence: One content photo in the 26 saved pages (loft bedroom case study, repeated on home and /our-work). Service pages, area pages and the quote page use drawn SVGs or no imagery. Nothing shows the engineer, van or real installs above the fold.
- Fix: Add genuine job photos through Hub (media and projects), with descriptive alt text naming the system and town. Start with the installation, servicing and top area pages.
- Screenshot: screenshots/services-installation_desktop-atf.png

### V6 [Medium] Home hero buttons are cut off at tablet width
- Evidence: At 768px 'GET MY PRICE' starts at x=-17 and 'SERVICING & REPAIRS' ends at x=785. Three size-lg buttons sit in one non-wrapping row. There is no scroll bar because the overflow is clipped.
- Fix: platform/apps/website/src/components/blocks/HeroBlocks.tsx:41: add sm:flex-wrap.
- Screenshot: screenshots/verify_home_768.png

### V7 [Medium] Chat button covers 'Details' on the quote estimate bar (640-1023px)
- Evidence: At 768px the floating chat button sits on the live-estimate bar's Details control. The widget is hidden on /get-a-quote only below 640px, while the bar stays until 1024px.
- Fix: platform/apps/website/src/components/interactive/ChatWidget.tsx:55: use 'hidden lg:flex' for /get-a-quote.
- Screenshot: screenshots/verify_quote_768.png

### V8 [Medium] Text is clipped at 320px wide (reflow, WCAG 1.4.10)
- Evidence: Home H1 needs 326px in a 288px box and 'Nottinghamshire' is cut off. On /services/installation and /areas/mansfield the hero column is forced to 306px in a 288px container (the 'Speak to our experts' button is 304px wide).
- Fix: platform/apps/website/src/components/blocks/HeroBlocks.tsx h1: smaller size below 360px, e.g. text-[clamp(2rem,11vw,2.6rem)]. platform/apps/website/src/components/blocks/DetailHero.tsx:22 and :47-51: add min-w-0 to the text column and let button labels wrap.
- Screenshot: screenshots/verify_home_320.png

### V9 [Medium] Area-page map leaves a blank strip in its card on desktop
- Evidence: On /areas/mansfield at 1920px the map is 256px tall inside a taller 4:3 card, leaving an empty band below it.
- Fix: platform/apps/website/src/components/illustrations/CoverageMap.tsx:34: add h-full to the root div. The map also labels Derby, Long Eaton and Grantham: TO CONFIRM coverage (Q-14).
- Screenshot: screenshots/verify_mansfield_1920.png

### V10 [Low] Quote form's first choice is below the mobile fold
- Evidence: At 375x812 the intro, F-Gas line and rotating banner fill the screen; only the step 1 heading shows above the estimate bar.
- Fix: Shorten the intro and reduce top padding on /get-a-quote at mobile widths.
- Screenshot: screenshots/get-a-quote_mobile-atf.png

### V11 [Low] Floating chat button overlaps page content on phones
- Evidence: It sits over the 'F-Gas certified engineers' line at the home fold and over body text while scrolling.
- Fix: Shrink it on small screens or move chat into the bottom call/quote bar.
- Screenshot: screenshots/home_mobile-atf.png

### V12 [Low] Very small logo tagline
- Evidence: 'AIR CONDITIONING' in the logo renders at 9.6px on mobile.
- Fix: Raise to about 11px in components/ui/logo.tsx.
- Screenshot: screenshots/home_mobile-atf.png

## What passes

- H1 is visible above the fold on all four pages at 375x812 and 1920x1080.
- Mobile CTA: header call icon (44x44) on all four pages. Home, installation and Mansfield also show a hero quote button (240-343 x 56) and a fixed 'Call us / Get my price' bar (48px high). /get-a-quote replaces the bar with the live estimate bar.
- WCAG 2.2 SC 2.5.8: footer links are 21px high but pass the spacing exception (40px pitch). No other sub-24px target in the initial state apart from the visually hidden skip link. Many targets are under the 48px guideline, mostly text links. Accordion-expanded and later quote-wizard states were not measured.
- No horizontal scroll bar at 320, 375, 768 or 1920 (see V6 and V8: some overflow is clipped instead).
- Lab CLS 0 on all eight loads. Form controls found were not under 16px (step 1 of the quote wizard only).
- Sticky header (68px) plus bottom bar (65px) take about 16% of a 375x812 screen; acceptable.

## Images

- Good: The content photo has alt text ('Loft Bedroom air conditioning'), is served as WebP with srcset and sizes, and is lazy-loaded on listing pages
- Good: SVG illustrations: decorative ones are aria-hidden; meaningful ones have role=img and aria-label
- Good: OG/Twitter image 1200x630 with alt
- Alt gap check: No content image is missing alt
- Alt gap check: The photo alt omits the town; suggest a fuller description once the location is confirmed (the card reads 'West BridgeFord', likely a typo for West Bridgford)
- Alt gap check: The map aria-label is announced twice on area pages (hero and footer)
- Decorative: No raster decorative images; decorative SVGs are correctly hidden.
- Limit: Only 1 real photo, so alt coverage says little. AVIF not tested as an offered format beyond one request that returned WebP.

Raw measurements: findings/visual-measurements.json
