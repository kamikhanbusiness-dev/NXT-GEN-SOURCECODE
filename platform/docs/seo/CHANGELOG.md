# SEO changelog

Every SEO change to nxtgenairconltd.com, newest first: what changed and why. Results and analytics numbers are kept
privately (this repository is public). Maintained by the `seo-expert` agent (`.claude/agents/seo-expert.md`).

## 2026-12-27: Page metadata in `<head>` for Googlebot (PR #TBD)

- Googlebot now gets each page's title, description, robots tag and canonical inside `<head>` (Next.js
  `htmlLimitedBots`: Next's own list plus Googlebot). Pages rendered on demand, such as a guide published after the
  last deploy, used to stream that metadata into `<body>` for Googlebot.
- Why: Google ignores a canonical outside `<head>`; URL Inspection showed "no user-declared canonical" for the three
  guides. Visitors are unaffected; Googlebot gets a fresh render instead of the cached page, as Bingbot already did.
- Review date: 2027-01-24.

## 2026-12-27: SEO agent set up

- Added the `seo-expert` agent with a daily check, a weekly measure → plan → implement → report cycle and a monthly
  review. Private data and reports go in `misc/Marketing/seo-agent/` (git-ignored).
- Review date: first weekly report once Search Console and GA4 API access is set up.

## 2026-12-24: Local copy for five town pages (PR #45)

- Nottingham, Arnold, Carlton, Newark and Grantham got an "Air conditioning in {town}" section: house types,
  neighbourhoods, conservation areas, the council that handles planning. Town intros can now hold more than one
  paragraph (the first stays in the hero).
- Why: town pages shared too much text with each other; every indexed town page is now over 50% unique.
- Review date: 2027-01-21.

## 2026-12-24: Three advice guides (PR #44)

- Published /blog/loft-conversion-air-conditioning, /blog/air-con-not-cooling and
  /blog/does-air-conditioning-need-planning-permission, linked from the matching service pages. /blog indexed; footer
  "Advice" link; guides listed in llms.txt.
- Why: answer searches the service pages didn't cover (loft too hot, not cooling, planning permission).
- Review date: 2027-01-21.

## 2026-12-24: Brand names, keyword headings, two FAQs (PR #43)

- Structured data alternateName: NXTGEN, NXTGEN Air Con, Next Gen Air Conditioning, the domain.
- Servicing and repairs H1s now include "Air Conditioning".
- FAQs: air-to-air heat pump (home air conditioning), fault codes (repairs).
- Why: match brand searches and the words people use. Review date: 2027-01-21.

## 2026-12-24: Town page stories, llms.txt, menu links (PR #42)

- Each indexed town page tells its own job stories and has town-specific FAQs. Added /llms.txt. Header "Servicing"
  and "Commercial" link to the real service pages; footer "Price Promise" became "Price guide".
- Review date: 2027-01-21.

## 2026-12-24: Service page depth and price guide (PR #41)

- The five service pages went from about 30 words of description to 130–280, with FAQs (FAQPage), recent jobs and
  price-range schema. New /air-conditioning-cost price guide. Beeston, Mansfield and Southwell set to noindex until
  they have a local job.
- Review date: 2027-01-21.

## 2026-12-24: Audit fixes, batch 1 (PR #39)

- Repair and servicing buttons open the right enquiry form; cookie dialog server-rendered and faster on mobile; page
  titles shortened; /home and /areas/nottinghamshire redirect (301); planning permission FAQ corrected; default share
  image; sitemap priority and changefreq removed.
- Review date: 2027-01-21.

## 2026-12-22 to 2026-12-23: Go-live set-up

- Indexing switched on; Search Console and Bing Webmaster Tools verified; sitemap submitted; IndexNow added; GA4
  added behind cookie consent; unconfirmed trust claims removed.
