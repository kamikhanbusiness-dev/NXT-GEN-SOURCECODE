# SEO strategy — NXTGEN Air Conditioning

Status: **draft** · written 2026-12-22 · owner: dev team (us) · client: Ian

**Goal.** When someone in Nottinghamshire searches for air conditioning, NXTGEN should appear in the Google map pack (the 3 businesses with a map) and on page one of the normal results. Those visits should turn into calls and quote requests.

**Honest expectation.** Nobody can promise #1 on Google. For a local trade business, the map pack usually starts moving in **6–10 weeks** once the Google Business Profile and reviews are in place. Page-one rankings in the normal results take **3–6 months**: "air conditioning Mansfield" comes first, "air conditioning Nottingham" later. Each month we report what has moved.

---

## Where we are today (22 Dec 2026)

| Area                                  | State                                                                              | Blocks ranking?                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Hosting                               | Vercel London, always on, fast. The "waking up" screen is gone.                    | ✅ fixed                                               |
| Google indexing                       | **Off.** `NXTGEN_ALLOW_INDEXING=false` on Vercel, so robots.txt says `Disallow: /` | 🔴 Google cannot list us at all                        |
| Address in structured data and footer | Placeholder: "Unit 1, Example Business Park, NG1 1AA"                              | 🔴 wrong name/address/phone details hurt local ranking |
| Social links                          | `g.page/` and `facebook.com/` are empty placeholders; Instagram is real            | 🟠                                                     |
| Opening hours                         | Placeholder: Mon–Fri 8–6, Sat 9–2, Sun emergencies                                 | 🟠 must match Google Business Profile                  |
| Google Business Profile               | Unknown whether Ian has one                                                        | 🔴 the map pack is where most local calls come from    |
| Reviews                               | 0 on site; Google count unknown                                                    | 🔴 the biggest map-pack factor we control              |
| GA4 / Search Console                  | Not set up (`ga4MeasurementId` empty)                                              | 🟠 we can't measure anything                           |
| Service pages                         | 5: installation, domestic, commercial, servicing, repairs                          | 🟢 good base                                           |
| Area pages                            | 12 towns plus the /areas hub (Mansfield page ≈ 480 words)                          | 🟢 good base; needs local proof                        |
| Blog                                  | 0 posts                                                                            | 🟠                                                     |
| Trust claims                          | Unconfirmed claims removed 2026-12-22 (rating, years, accreditations; Q-13)        | 🟠 add back with evidence once Ian confirms            |
| Out-of-county areas                   | Grantham confirmed (R-14, 2026-12-17); Derby and Long Eaton unconfirmed (Q-14)     | 🟡 Derby, Long Eaton: noindex until confirmed          |

The code is already SEO-ready: `HVACBusiness` / `Service` / `FAQPage` / `BreadcrumbList` / `BlogPosting` structured data, a sitemap, metadata per page, `hideStreet` support for service-area businesses, a GA4 slot, and fast rendering through cached server components. **The work left is mostly content, Google accounts and reviews, not code.**

---

## Phase 0 — Go live to Google (week 1)

Do these before anything else. Every other phase depends on them.

1. **Fix the business details in the hub** (Site settings), so they match exactly what goes on Google:
   - Ian works from home and has no premises, so we run him as a **service-area business**:
     - `hideStreet = true`
     - remove the fake street and postcode
     - keep locality "Nottingham" and region "Nottinghamshire"
     - code change: make `postalCode` optional in the structured data in `layout.tsx` when it is empty
   - Phone `07970 070021` and email `sales@nxtgenairconltd.com`, written the same way everywhere.
   - Real opening hours from Ian.
   - Remove the empty Google and Facebook links. Add the Google Business Profile link once it exists.
   - Remove or reword any trust claim Ian hasn't confirmed (Q-13), e.g. "F-Gas certified" in the Newark description.
   - Decide on Derby and Long Eaton (Q-14); Grantham, Newark and Southwell are confirmed (R-14). Until he answers, both pages are noindex and out of the sitemap. If he doesn't go there, delete them: a page for an area he doesn't cover is a bad lead and a weak signal.
2. **Turn indexing on**: set `NXTGEN_ALLOW_INDEXING=true` on the Vercel website project (production), redeploy, then check that `/robots.txt` allows `/` and points to the sitemap.
3. **Google Search Console**: verify the domain (DNS TXT record at Squarespace) and submit `https://nxtgenairconltd.com/sitemap.xml`. Use URL Inspection to request indexing for the home page, the 5 service pages and the top 4 area pages.
4. **Bing Webmaster Tools**: import from Search Console. This also covers ChatGPT and Copilot search, which use Bing's index.
5. **GA4**:
   - Create the property and put the Measurement ID in the hub.
   - Add events for `phone_click` (tel: links), `whatsapp_click`, `quote_submitted` and `contact_submitted`, and mark them as **key events**. These are the numbers Ian cares about.
   - Link GA4 to Search Console.
6. **Check the result**:
   - Rich Results Test on home, a service page and an area page.
   - PageSpeed Insights on mobile: target LCP < 2.5 s, INP < 200 ms, CLS < 0.1.

## Phase 1 — Google Business Profile (weeks 1–3) · the biggest single win

For "aircon near me" searches, the map pack shows above the normal results and takes most of the clicks.

- **Claim or create** the profile with Ian's Google account, and add us (Kami's account) as **Manager**. We never own his profile.
- **Service-area set-up**:
  - hide the address
  - service areas: Nottingham, Mansfield, Newark, Arnold, Beeston, Carlton, Hucknall, Southwell, West Bridgford… (up to 20; the same list as the site)
  - verification is usually a video of the van, tools and signage. Ian has to do this part himself.
- **Primary category**: _Air conditioning contractor_. Secondary: _Air conditioning repair service_, _HVAC contractor_, _Air conditioning system supplier_. Not _Heat pump supplier_: he doesn't do heat pumps (R-01).
- **Fill in everything**:
  - services, each with a short description and a "from" price if he is happy with that
  - the description (750 characters, written by us, natural wording)
  - opening hours matching the site
  - website `https://nxtgenairconltd.com/?utm_source=gbp` and an appointment link to `/get-a-quote?utm_source=gbp`
- **Photos**: 10 to start, then 2–4 a week. Real jobs, the van, Ian at work. No stock photos.
- **Weekly Google post**: a finished job with a photo, a seasonal tip, or an offer.
- **Q&A**: seed the 5 most common customer questions (taken from the site's FAQs) and answer them.

## Phase 2 — Reviews (ongoing from week 1)

Ranking factors we can influence: how many reviews he has, how recent they are, and replies to them.

- **Target**: 20 Google reviews in 3 months, then 4+ every month after that.
- **How**:
  - After each job, Ian sends the review short-link by WhatsApp. We give him a ready-to-copy message.
  - Add a printed QR card to the van and invoice.
  - Later: an automatic "how did we do?" email from the hub when a job is marked complete. That is a small feature; it's the user's call whether to offer it.
- **Ian replies to every review** within 48 hours (we can draft the replies). Mentioning the town and the service in a reply helps, e.g. "Glad the new split system in Arnold is keeping you cool".
- **On the site**: show real reviews only (the reviews and testimonials tables are empty today). `AggregateRating` structured data only goes out when there are real reviews behind it. **Never fake, buy or copy reviews.** Google removes them and can suspend the profile.
- Never offer discounts in exchange for reviews (against Google's policy).

## Phase 3 — Consistent business details and listings (weeks 2–6)

Google cross-checks the business name, phone and area across the web. They must read **exactly** the same everywhere:
`NXTGEN Air Conditioning Ltd · 07970 070021 · nxtgenairconltd.com · Nottinghamshire`

Priority listings:

1. Bing Places (import from Google)
2. Apple Business Connect (Apple Maps and Siri)
3. Facebook Business Page (also fixes the empty social link)
4. Yell
5. Checkatrade or TrustATrader (vetting also produces reviews)
6. Thomson Local, Scoot, Cylex, FreeIndex, Hotfrog
7. Companies House: check the registered name matches
8. Trade bodies, once confirmed (Q-13): REFCOM / F-Gas register, and the Mitsubishi / Daikin installer finders (Q-09). These are strong links and trust signals.

Keep one spreadsheet of logins and status for each listing.

## Phase 4 — On-page: services × towns (weeks 2–8)

**Keyword map** (one main search per page, so our own pages don't compete with each other):

| Page                   | Main search                              | Supporting searches                                |
| ---------------------- | ---------------------------------------- | -------------------------------------------------- |
| Home                   | air conditioning Nottingham              | aircon Nottinghamshire, air con company Nottingham |
| /services/installation | air conditioning installation Nottingham | aircon fitting, split system installation          |
| /services/domestic     | home air conditioning Nottingham         | bedroom air con, air con for house                 |
| /services/commercial   | commercial air conditioning Nottingham   | office air con, shop air conditioning              |
| /services/servicing    | air conditioning servicing Nottingham    | aircon maintenance, annual service                 |
| /services/repairs      | air conditioning repair Nottingham       | air con not cooling, aircon engineer               |
| /areas/{town}          | air conditioning {town}                  | aircon {town}, air con installation {town}         |

**Make each area page truly local.** Google ignores 13 copies of the same page with the town name swapped. Each page needs:

- a real job in or near the town, with a photo and a line from the customer
- the local postcodes covered (e.g. NG18–NG21 for Mansfield) and nearby villages
- something specific to the town: housing type (new-builds vs terraces), typical rooms, commercial estates nearby
- the town's own FAQ, e.g. "How quickly can you get to Newark?"
- links to the relevant services and nearby towns
- 600–900 words of useful content, not padding

Order: Nottingham → Mansfield → West Bridgford → Beeston → Arnold → Hucknall → Newark → Carlton → Southwell.

**Service pages**: add a price guide ("from £…" only if Ian agrees), the process step by step, brands he fits, how long a job takes, guarantees, real photos and a strong call-to-action: phone, WhatsApp and quote.

**Every page**: one H1 with the search phrase; a title under 60 characters; a description under 155 characters with a call to action; alt text on photos; the phone number visible and clickable on mobile.

## Phase 5 — Content plan (2 pieces a month from January)

Answer what people actually ask before they buy. Each article links to a service page and to the quote form.

| Month | Pieces                                                                                                           |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| Jan   | "How much does air conditioning cost in Nottingham? (2027 price guide)" · Our Work: first case study             |
| Feb   | "Do you need planning permission for air conditioning in the UK?" · new area page or upgrade (Nottingham)        |
| Mar   | "Air conditioning vs heat pump: which is right for your home?" · "Air con for a home office or garden room"      |
| Apr   | "How often should air conditioning be serviced?" · area upgrade (Mansfield)                                      |
| May   | "Best air conditioning for bedrooms: quiet split systems" · "Getting ready for summer: book before the heatwave" |
| Jun   | "Running costs: how much electricity does air con use?" · commercial case study                                  |

**Seasonality.** UK aircon searches peak from May to August, so the content has to be indexed by **April**. Searches for heating with heat pumps and servicing pick up from October.

**"Our Work" gallery.** Add one project per job, with photos, the town, the system fitted and a customer quote. It's the strongest proof we have, and it feeds Instagram, Google posts and the area pages.

**AI search.** ChatGPT, Google's AI Overviews and Perplexity cite pages with clear, direct answers. Keep the FAQ answers short and factual, and repeat the same business facts everywhere.

## Phase 6 — Local links and mentions (month 2 onwards)

A few local, relevant links beat hundreds of directory links. **Never buy links.**

- **Suppliers and brands**: installer finders (Mitsubishi Electric, Daikin, Fujitsu), and the wholesalers' local installer lists.
- **Local partners**: electricians, builders, kitchen and loft-conversion firms, letting agents, offices and gyms he has fitted. Swap "recommended trades" mentions or write a case study for their blog.
- **Community**: sponsor a local football team or event (they usually link to sponsors); Chamber of Commerce membership (D2N2 / East Midlands Chamber).
- **Local press**: a heatwave tip story pitched to the Nottingham Post or West Bridgford Wire in June.
- Track new links each month in Search Console's Links report.

## Phase 7 — Paid search (optional, starts immediately)

Organic ranking takes months, while Google Ads brings calls in week one. Options:

- **Local Services Ads** ("Google Guaranteed") if available for HVAC in his area: he pays per lead, not per click.
- A small search campaign (£10–£20 a day) on "air conditioning installation Nottingham", with phone-call ads during his hours.
- Measured with the same GA4 key events. We stop or scale down once organic results bring enough calls.

Management is an optional extra in the retainer; it's Ian's choice.

---

## Measuring it (monthly report to Ian)

| KPI                                           | Source               | 3-month target            | 6-month target      |
| --------------------------------------------- | -------------------- | ------------------------- | ------------------- |
| Calls + WhatsApp + quote requests from Google | GA4 key events + GBP | baseline → +50%           | 2× baseline         |
| Google reviews                                | GBP                  | 20                        | 35+                 |
| Map-pack position, "air conditioning {town}"  | geo-grid rank check  | top 3 in Mansfield/Newark | top 3 in most towns |
| Page-one keywords                             | Search Console       | 15                        | 40                  |
| Organic clicks/month                          | Search Console       | baseline                  | 3× baseline         |
| Pages indexed                                 | Search Console       | all public pages          | —                   |
| Core Web Vitals (mobile)                      | PageSpeed / CrUX     | all "good"                | all "good"          |

Report format: one page. What we did, what moved, leads this month vs last month, what's next. Plain English, no jargon.

## Timeline at a glance

| When       | Focus                                                                                                             |
| ---------- | ----------------------------------------------------------------------------------------------------------------- |
| Week 1     | Phase 0 go-live: details fixed, indexing on, Search Console, GA4. Start the Google Business Profile.              |
| Weeks 2–4  | Google Business Profile verified and complete. Review requests start. Top listings (Bing, Apple, Facebook, Yell). |
| Month 2    | Area page upgrades (Nottingham, Mansfield, West Bridgford). First 2 articles. Remaining listings.                 |
| Month 3    | First local links. More case studies. Review count ≈ 20. First rankings report vs baseline.                       |
| Months 4–6 | Summer content live by April. Remaining area pages. Push for the map pack in Nottingham.                          |

## What we need from Ian

1. Google Business Profile: does he have one? Manager access for us, and he does the verification video.
2. OK to hide the street address and show "Nottinghamshire" (service-area business).
3. Real opening hours, and whether he takes emergency call-outs.
4. Areas he really covers. Derby and Long Eaton: yes or no? (Q-14; Grantham, Newark and Southwell confirmed in R-14)
5. Accreditations he actually holds (F-Gas / REFCOM number, brand approvals, insurance, guarantees) (Q-13), and brands fitted (Q-09).
6. Photos of past and ongoing jobs, plus permission to name the town.
7. Ask every happy customer for a Google review (we give him the link and message).
8. Facebook page: does one exist?

## Rules we keep

- Only real reviews, real photos and confirmed claims go on the site or on Google.
- Business name, phone and area are identical everywhere.
- No bought links, no keyword stuffing, no copy-paste town pages.
- Ian owns all accounts (Google Business Profile, GA4, Search Console); we have manager access.
