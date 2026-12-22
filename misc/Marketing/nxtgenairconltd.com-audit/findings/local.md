# Local SEO findings: nxtgenairconltd.com (2026-12-22)

**Score: 21/100.** SAB, home services (HVAC). Free tier: no DataForSEO, no Google Maps data.

| Dimension | Weight | Score |
|---|---|---|
| GBP signals | 25% | 5 |
| Reviews and reputation | 20% | 5 |
| Local on-page | 20% | 55 |
| NAP and citations | 15% | 20 |
| Local schema | 10% | 40 |
| Local links and authority | 10% | 8 |

## NAP comparison

| Source | Name | Address | Phone |
|---|---|---|---|
| Footer / contact / privacy | NXTGEN Air Conditioning Ltd | Unit 1, Example Business Park, NG1 1AA (placeholder) | 07970 070021 |
| JSON-LD | NXTGEN Air Conditioning (legalName ...Ltd) | same placeholder | 07970 070021 |
| tel: links | - | - | +447970070021 (consistent) |
| Companies House 16480819 | NXTGEN AIR CONDITIONING LIMITED | 1st Floor, 49 High Street, Hucknall NG15 7AW (registered office) | - |
| Cylex (search snippet only) | not visible | Office 1, 156 High Rd, Beeston NG9 2LL | 07970 070021 |

Email sales@nxtgenairconltd.com is consistent. Meta tags carry no address or phone.

## SAB handling
Not handled: a street and postcode are shown, hideStreet is off, geo points at the city centre, no 'we come to you' statement on contact ('Visit us' invites visits). Change 'Visit us' to the area covered.

## GBP checklist
Detected: nothing (no profile link, place reference, map embed, review widget or posts). Present on site and reusable: phone, Instagram, services, FAQs. Missing: profile (unknown), primary category, service areas, hours, photos, reviews, website UTM link.

## Reviews
Real reviews: 0. Google count/rating: unknown. Velocity and response rate: not measurable. The published 4.9 claim is unsupported (L01). UK home services: no sector ban on review markup, but Google ignores self-serving LocalBusiness stars. Ask every customer (no gating, no incentives), steady cadence, reply to all. A target of 20 in 3 months depends on winter job volume; set it from Ian's job count.

## Schema
HVACBusiness is the right subtype. Present: name, address, telephone, url, email, geo, hours, areaServed. See L03, L10, L11. Area pages emit Service + BreadcrumbList + FAQPage, with provider @id (good). postalCode on a City is filled with district prefixes; harmless, low value.

## Map-pack competitor landscape (indicative, NOT Google's map pack)
Source: one Brave search per query plus site fetches. Rank and proximity not verified.

**air conditioning Nottingham**: Brave local block: Polar Air (98 Mansfield Rd NG1; claims 25+ years), S.H Refrigeration (NG14), Trent Refrigeration (NG2). Organic: nottinghamairconditioning.co.uk (NG2 business park; Google review section, no area pages), Atkins AC (Woodthorpe; says founded 2024, shows Google 5.0, REFCOM, no area pages), Not Just Cooling, Lee Jackson, Checkatrade category pages.

**air conditioning Mansfield**: Chill Air Conditioning (premises NG18 5ES; dedicated Mansfield page, roughly 2,500 words incl. chrome, local case study, 10 Google reviews, REFCOM), Hybrid Air Conditioning (NG18; started 2024; REFCOM, Mitsubishi Electric and Samsung partner claims), DDF Electrical (town page), plus lead-gen pages.

Reading: newer firms (2024) already compete with verifiable accreditations and reviews, so honest proof is the gap. Chill and Hybrid are physically in Mansfield, so a hidden-address business based elsewhere will struggle for the Mansfield pack. Proximity (about 55% of ranking variance in one vendor study) is outside our control.

## Findings

### L01 [Critical] Unverified trust claims published as fact
Evidence: About, home, services and site meta show 'Rated 4.9 out of 5 by hundreds of happy homeowners and businesses', '1,500+ systems installed', '12+ years', 'since 2012' (about meta; foundingDate in JSON-LD), REFCOM Registered, NICEIC Approved, F-Gas, four 'Team member' cards. The seed file platform/scripts/content/source/site.ts:44-49 labels these 'replace with real figures' (rating 4.9/214); content.ts:162 holds the 4.9 line. Companies House 16480819 NXTGEN AIR CONDITIONING LIMITED was incorporated 28 May 2025 (earlier sole-trader history is possible, unconfirmed). Q-13 is open.
Fix: Before indexing is turned on, remove or replace in the Hub every claim Ian cannot evidence: rating line, stats strip, accreditations, founded year (Settings -> Trust), placeholder team. Publishing invented reviews or ratings is a legal risk (DMCC Act 2024, CAP Code): confirm with counsel; this is not legal advice.

### L02 [Critical] Site is blocked to Google (deliberate pre-launch)
Evidence: robots.txt Disallow: / while meta robots says index, follow.
Fix: Turn on NXTGEN_ALLOW_INDEXING only after L01 and L03 are fixed.

### L03 [Critical] Placeholder address in footer, contact, privacy and JSON-LD
Evidence: 'Unit 1, Example Business Park, NG1 1AA' appears on all 26 corpus pages and /privacy, though the owner has no premises. geo 52.9548,-1.1581 is the city centre.
Fix: Hub -> Site settings: hideStreet on, clear street and postcode. Code: layout.tsx:53-60 omit empty postalCode (and streetAddress); Footer.tsx:81 and site-view.ts:29 already drop the street but still print the postcode; delete geo for the SAB.

### L04 [Critical] No Google Business Profile found or linked
Evidence: No listing surfaced in Bing or Brave searches for the name or phone; Google Maps could not be read (JS only), so existence is UNKNOWN, not disproved. sameAs holds the empty 'https://g.page/'. No map embed, review link or place ID on site.
Fix: Ask Ian. If none, create as a service-area business with address hidden; primary category 'Air conditioning contractor'. Do not add 'Heat pump supplier' (R-01: client does not do heat pumps).

### L05 [High] Off-site NAP conflict: third address
Evidence: Brave snippet of a Cylex 'HVAC Contractors in Beeston' page shows 'Office 1, 156 High Rd, Beeston NG9 2LL, 07970 070021' (business name not visible; page returned 403 on fetch). Registered office is 1st Floor, 49 High Street, Hucknall NG15 7AW, an address shared by many companies (one directory lists 59 to 142). Site shows a placeholder.
Fix: Ask Ian what 156 High Rd is. Claim/correct or remove the Cylex entry. Do not use the registered office as the GBP address.

### L06 [High] No company trading disclosures on site
Evidence: No company number, registered office or place of registration on the corpus pages or /privacy.
Fix: Add to footer: registered in England and Wales, no. 16480819, registered office (after Ian confirms this company is his). Companies (trading disclosures) rules require it for limited company websites; confirm with accountant.

### L07 [High] Area pages are near-duplicates
Evidence: 12 town pages (plus the /areas hub; the brief and strategy say 13), 240-264 words of non-nav text; 4-word-shingle unique share 15-24% (mean Jaccard 0.55-0.60 to the other pages). Unique content is one intro sentence, three chips, postcodes. Same three FAQs, same service cards, no project, photo, review or town FAQ. Town swap test fails. 12 pages is under the 30-page warning and 50-page stop gates, but below the 60% (and 40% floor) uniqueness those gates use.
Fix: Keep Nottingham, West Bridgford, Beeston, Arnold, Hucknall, Mansfield, Newark indexed only as each gets real proof; noindex (Hub area SEO noindex) pages with none, especially Derby and Long Eaton until confirmed. Add no new towns without a real job.

### L08 [High] Coverage claims: Derby and Long Eaton unconfirmed
Evidence: Derby (East) and Long Eaton are Derbyshire; /areas copy says 'parts of Derbyshire' (Q-14). Grantham, Newark and Southwell ARE confirmed by Ian on 2026-12-17 (client-brain R-14), so the strategy and audit context are out of date on Grantham. Footer map also shows Loughborough (Leicestershire).
Fix: Confirm Derby/Long Eaton/Loughborough; remove or noindex if no.

### L09 [High] No reviews, and 'Reviews' nav link goes to a missing anchor
Evidence: 0 real reviews on site; header 'Reviews' links to /#reviews but no element with id=reviews exists on the home page.
Fix: Hide the link until real reviews exist; start review requests once the GBP is verified.

### L10 [Medium] sameAs contains two empty placeholders
Evidence: https://g.page/ and https://facebook.com/ (also in footer links).
Fix: Clear in Hub -> Site settings; keep Instagram; add GBP URL later.

### L11 [Medium] LocalBusiness schema defects
Evidence: Correct subtype HVACBusiness. Problems: placeholder address/hours/foundingDate; city-centre geo at 4 decimals; no image or logo; areaServed uses compound non-place names ('Arnold & Mapperley', 'Derby (East)') typed City; Sunday emergency not represented; layout.tsx:73-75 would emit self-serving aggregateRating if Hub rating is set (ineligible for review stars on LocalBusiness/Organization). Currently no aggregateRating is emitted.
Fix: Remove the aggregateRating block; add logo/image; use plain place names and AdministrativeArea Nottinghamshire; keep the GBP name equal to the real trading name.

### L12 [Medium] F-Gas claim in default area description and FAQ
Evidence: areas/[slug]/page.tsx:31 hardcodes 'local F-Gas certified engineers'; FAQ says all engineers hold F-Gas; company-level REFCOM registration was not verified (register not queryable with the tools used).
Fix: Get the certificate/REFCOM number; until then remove from template and FAQ.

### L13 [Medium] No citations found
Evidence: None found for Yell, Checkatrade, TrustATrader, Yelp, BBB (not relevant in UK), Facebook, Bing Places, Apple in search; only Companies House and auto-generated company-data sites (192.com etc.) plus the Cylex snippet. Yell, Checkatrade and Cylex refused automated fetch, so absence is not proven.
Fix: Fix NAP first, then Bing Places, Apple Business Connect, Facebook, Yell, Checkatrade or TrustATrader, Cylex, FreeIndex; REFCOM and brand installer finders only when accreditation is real.

### L14 [Low] Title/H1 and proof gaps
Evidence: Area titles are 'Air Conditioning {Town}' (fine). The only case study has a misspelt town ('West BridgeFord'), thin text (about 100 words) and is not linked from the West Bridgford area page.
Fix: Fix spelling in Hub; add description and customer line; link from area page.

## Where this differs from platform/docs/SEO-STRATEGY.md
1. Trust claims are far wider than 'F-Gas and accreditations' (L01); this belongs at the top of Phase 0.
2. Grantham is client-confirmed (R-14); only the Derbyshire towns are open.
3. Phase 1 suggests 'Heat pump supplier' as a category 'if he fits heat pumps'; R-01 says he does not. Leave it out.
4. 'The code is already SEO-ready' is too generous: postalCode, geo, self-serving aggregateRating, hardcoded F-Gas template, broken /#reviews link.
5. 'Mansfield first, top 3' is not safe until the verification location is known. Lead with the towns nearest it.
6. 600-900 words on all of the town pages is the wrong unit: fewer pages with real proof beat 12 padded ones.
7. GBP Q&A seeding: Google has been withdrawing Q&A; check it still exists before planning it. Also verify Local Services Ads actually covers HVAC in the UK.
8. It omits the Cylex address conflict, the Companies House record and trading disclosures. The 6-10 week map-pack estimate is optimistic for a new company with no reviews.

## Top 10 actions
1. Remove unsupported claims (L01). 2. Ask Ian the list below. 3. Fix address/SAB and placeholders (L03, L10). 4. Real hours. 5. Create/verify GBP (L04). 6. Fix Cylex and add company disclosures (L05, L06). 7. Then enable indexing (L02). 8. Review requests (L09). 9. Core citations (L13). 10. Rebuild or noindex area pages (L07, L08).

## Facts to confirm with Ian
- Is Companies House 16480819 (incorporated 28 May 2025) your company? Its only listed director does not have the first name Ian.
- Did you trade before May 2025? Evidence for 12+ years, since 2012, 1,500+ installs.
- Is there any real rating? Where do '4.9' and reviews come from?
- F-Gas certificate(s), REFCOM number, NICEIC number, insurance, warranty length, finance offer, payment methods.
- What is 'Office 1, 156 High Rd, Beeston NG9 2LL' shown with your number on Cylex?
- Where do you work from (private, for GBP verification only): affects which towns can realistically reach the map pack.
- Do you have a Google Business Profile, under which name, and which Google account?
- Real opening hours and whether Sunday emergency call-outs exist.
- Derby, Long Eaton, Loughborough: covered? (Grantham, Newark, Southwell already confirmed 17 Dec.)
- Brands fitted (Mitsubishi Electric or Heavy), and any manufacturer installer status.
- Real jobs, photos and permission to name towns; names/photos for the team section or remove it.
- Facebook page: exists?

## Limitations
No DataForSEO data was supplied. Google Maps/GBP, rank positions, review velocity, backlinks and the F-Gas/REFCOM/NICEIC registers were not verified. Yell, Checkatrade and Cylex refused fetches and search was rate-limited, so 'not found' does not mean absent. The corpus was saved HTML; no extra render was run.