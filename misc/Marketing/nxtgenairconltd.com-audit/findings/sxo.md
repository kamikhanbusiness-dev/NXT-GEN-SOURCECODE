# SXO findings: nxtgenairconltd.com (2026-12-22)

SXO Gap Score is separate from the SEO Health Score. **Homepage SXO Gap Score: 50/100.**

## 1. Lead finding

Page types mostly match. The local queries reward installer service or location pages, and NXTGEN has them. The gaps are:

1. **HIGH (urgent): trust claims with nothing on the site behind them.** The homepage shows "Google reviews: Rated 4.9 out of 5 by hundreds of happy homeowners and businesses", "1,500+ systems installed", "12+ years" and "F-Gas, REFCOM and NICEIC accredited". The site shows 0 reviews and 1 case study (dated October 2026). Accreditations are open question Q-13, and whether a Google Business Profile exists is unknown. Confirm each claim or remove it before launch (Hub -> homepage blocks; seed copy is in `platform/apps/website/src/content/cms-snapshot.json:47,381,396`). Publishing unsubstantiated review claims is also a UK consumer-law risk (DMCC Act 2024).
2. **CRITICAL mismatch for "air conditioning cost uk": no page exists.** 9 of the 10 results are cost guides and 1 is a calculator. NXTGEN has 0 blog posts, and `/get-a-quote` is a tool with no explanatory content.
3. **HIGH: the broken-unit journey ends in the installation quote tool.** `/services/repairs` and `/services/servicing` say "Get an instant price online, then book your free, no-obligation survey" and link to `/get-a-quote`, which asks about property type, bedrooms and rooms. No repair or service path was seen in it.
4. **HIGH: thin, proof-free pages.** `/services/installation` has about 385 words and `/areas/mansfield` about 423 (both counts include header and footer). Neither has a photo. Competing pages fetched run about 900 to 2,000 words.
5. **MEDIUM: the "Reviews" nav link is dead.** It points to `/#reviews`, and no element with `id="reviews"` is in the saved homepage HTML or render.

(The blanket `Disallow: /` is the known pre-launch setting. Nothing here can rank until it is lifted.)

## 2. SERP analysis

Source: WebSearch (US-only index, no UK geolocation, organic links only). Positions are indicative, not UK rankings.

| Query | Results seen | Mix | Dominant type (consensus) | NXTGEN page | Fit |
|---|---|---|---|---|---|
| air conditioning installation Nottingham | 10 | 7 service/city pages, 3 installer homepages, 0 directories | Local service page (100% providers) | /services/installation | ALIGNED type, MEDIUM-HIGH depth gap |
| air conditioning Mansfield (+ "Nottinghamshire NG18 installers") | 10 | 7 directories, 3 installer pages (the unqualified query returned only US Mansfields) | Directory (70%, low confidence) | /areas/mansfield | MEDIUM: right type for the provider slots, weak proof; citations needed |
| air con servicing Nottingham | 9 | 6 HVAC firms, 3 car air-con garages | Local service page (67%) | /services/servicing | ALIGNED type, HIGH depth gap; car intent is mixed in |
| air conditioning cost uk | 10 | 9 guides, 1 calculator | Guide/blog (90%) | none | CRITICAL |

Pages checked on competitors:
- [Eco Happy Nottingham](https://ecohappy.co.uk/air-con/nottingham/): about 1,500-1,800 words, prices from £2,160, Trustpilot 4.6 (733), 7 FAQs, planning, flats and conservation-area sections, finance. Sheffield head office.
- [Midland Air Con Nottingham](https://www.midlandaircon.co.uk/air-conditioning/air-conditioning-nottingham/): about 1,400 words, testimonials, calculators, accreditations. Birmingham address.
- [ArcticNord](https://arcticnord.co.uk/air-conditioning-installation-nottingham): about 1,000 words, "from £1,950" in the H1, 4 FAQs, process steps, no reviews or job photos.
- [Lee Jackson](https://www.leejacksonac.co.uk/): about 1,500-2,000 words, about 10 FAQs, 3 named business testimonials.
- [Chill Air, Mansfield](https://www.chillairconditioning.co.uk/air-conditioning-mansfield/): NG18 address, 10 Google reviews, project photos, "Book a Service or Repair" CTA.

### SERP features and question signals

| Feature | Observation |
|---|---|
| AI Overview | Not observable with this tool |
| Featured snippet | Not observable |
| People Also Ask | Live box hidden. See fallback below |
| Video / image packs | Not observable |
| Local pack | Not observable. Expected for these local queries, not verified |
| Discussions / forums | 1 Mumsnet thread on the bedroom question search |
| Related searches | Not observable |
| Ads | Not observable |

**Question-mining fallback (live Google PAA box hidden in WebSearch):**
- How much does it cost to put air conditioning in a bedroom?
- Do I need planning permission? Does a cooling-only unit differ from a heat/cool one?
- Is air conditioning worth it in the UK?
- What does a service cost, and is it needed to keep the warranty?
- What are the running costs, and does the price include VAT and electrical work?
- Can someone repair it the same day?

## 3. User stories (from observed signals)

1. As a homeowner (consideration), I want a fitted price for one bedroom, because hot nights disturb sleep, but I'm blocked by price uncertainty. *Signal: 10/10 cost results; Eco Happy and ArcticNord lead with a price.*
2. As a homeowner (awareness), I want to know whether I need permission and whether it is worth it, because I don't want a costly mistake, but sources disagree. *Signal: planning-permission and "worth it" results; competitor planning sections.*
3. As a small-business owner (consideration), I want an installer with comparable commercial work, because downtime costs money, but I can't judge who is credible. *Signal: commercial-specific pages; Lee Jackson's named business testimonials; TrustATrader and Checkatrade listings.*
4. As someone with a broken unit (decision), I want to know who can attend and what the call-out costs, because the room is unusable, but availability is unclear. *Signal: same-day repair search returned no confirmed slot; emergency listings.*
5. As a system owner (decision), I want the service price and contents, because the warranty depends on it. *Signal: servicing cost guides and calculators.*

## 4. Gap analysis

| Dimension | Home | Installation | Mansfield | Get a quote |
|---|---|---|---|---|
| Page type (15) | 13 | 13 | 11 | 9 |
| Content depth (15) | 9 | 5 | 5 | 5 |
| UX (15) | 9 | 9 | 8 | 11 |
| Schema (15) | 7 | 8 | 7 | 5 |
| Media (15) | 3 | 1 | 1 | 1 |
| Authority (15) | 4 | 4 | 3 | 5 |
| Freshness (10) | 5 | 5 | 4 | 5 |
| **SXO Gap Score** | **50** | **45** | **39** | **41** |

`/get-a-quote` is a conversion page, so judge it by the persona scores more than by ranking potential.

Evidence:
- **Home.** Title, H1 and H2 match "air conditioning Nottingham". About 918 words, size picker, price-from cards, FAQ. Only 1 `<img>` in the HTML (the case-study photo). HVACBusiness schema carries the placeholder address, `g.page/` and `facebook.com/`. Visible footer address "Unit 1, Example Business Park".
- **Installation.** Title matches the query. Two price bands, area links, Service + Offer schema. No process, FAQ, photos, brands, VAT statement or case-study link in the body.
- **Mansfield.** NG18/NG19, "30 minutes", 3 FAQs. The visible Q&A is generic travel/coverage copy. Its chips ("Commercial maintenance contracts", "Server-room cooling") skew to business buyers. No prices, photos, local job or review.
- **Get a quote.** Four steps, live estimate "Fully installed, inc. VAT", price before contact details (a real strength against gated forms). Heading "Your Instant Air Con Quote" says nothing about Nottingham, installation only, or how repairs are handled.

Cannibalisation to watch: `/` and `/areas/nottingham` both target "air conditioning Nottingham" (the area title is "Air Conditioning Nottingham City"). Let the homepage own the head term and give the area page a district/property-type angle.

## 5. Persona scores (Relevance / Clarity / Trust / Action, 25 each)

| Persona | Home | Installation | Mansfield | Get a quote |
|---|---|---|---|---|
| Homeowner, bedroom unit | 20/18/11/22 = **71** | 17/18/9/20 = **64** | 11/10/7/18 = **46** | 22/19/11/21 = **73** |
| Small-business owner | 15/13/10/17 = **55** | 10/9/8/15 = **42** | 15/13/7/16 = **51** | 14/13/9/17 = **53** |
| Broken unit | 14/12/9/19 = **54** | 4/5/6/10 = **25** | 12/10/7/17 = **46** | 3/5/6/5 = **19** |
| **Average** | **60** | **44** | **48** | **48** |

Weakest persona: **broken unit**. Installation and quote pages are not meant for repairs, but the repairs page sends people to the quote tool, so the low score is a real route. Trust is the weakest dimension on all four pages.

## 6. Priority actions

1. **Claims (Hub -> homepage).** Verify or remove the 4.9 rating, "hundreds", 1,500+, 12+ and the accreditations. Replace with real Google reviews and accreditation numbers once confirmed. Add `id="reviews"` with real reviews, or remove the nav link (Hub -> navigation).
2. **Repair route.** On `/services/repairs`, make the primary CTA "Call 07970 070021" and the secondary "Report a fault" linking to `/contact` with "Repair / breakdown" preselected. On servicing, use "Book a service". Add a one-line "Unit broken or due a service? Start here" link at the top of `/get-a-quote`. State real response times; "Same or next-day call-outs" needs the owner's confirmation.
3. **Cost guide (Hub -> Advice).** "Air conditioning installation cost in Nottingham (2027)": price table by room count, what changes the price, VAT, electrical work, running cost, service cost, then the size picker. Use NXTGEN's own confirmed prices. The national term is dominated by large sites; target the local and bedroom variants first.
4. **Installation page (Hub -> Services).** Add process and timeline, photos, brands, what is included and VAT status, planning/flats/conservation FAQs, and the loft case study. Aim for depth that answers these, not a word count.
5. **Mansfield and other area pages (Hub -> Areas).** Add home-buyer content, price-from, one real local job with photos and a review, and facts about local property types. Do not imply a Mansfield premises. Pause area pages that have nothing unique, and Derby, Long Eaton and Grantham until Q-14 is answered.
6. **Commercial.** Add a "For your business" block on the homepage and area pages linking `/services/commercial`, with a "Book a site survey" CTA, and a commercial case study when one exists.
7. **Off-site (for Mansfield).** Create or claim the Google Business Profile as a service-area business and list on Checkatrade or Yell and similar. A Nottingham-area SAB may still struggle in a Mansfield map pack against firms with NG18 addresses.

Cross-skill: `/seo content` (E-E-A-T), `/seo schema` (fix placeholders; FAQ markup is unlikely to earn rich results for a business like this), `/seo local` (Google Business Profile).

## TO CONFIRM
Reviews and rating, 1,500+ installs, 12+ years / founding year 2012, F-Gas/REFCOM/NICEIC, warranty and finance terms, same/next-day and Sunday call-outs, hours, area coverage, VAT status of service-page prices.

## Limitations
- WebSearch is US-only and returns no SERP features, so local pack, PAA, AI Overview, ads and UK positions are unverified. Check the four queries from a Nottingham location.
- Competitor word counts and details are estimates from a fetch summary. The DDF Electrical Mansfield page returned 404.
- Above-the-fold layout, mobile rendering and the later steps of the quote wizard were not visually tested.
- No Search Console or analytics data. All scores are analyst judgement.
