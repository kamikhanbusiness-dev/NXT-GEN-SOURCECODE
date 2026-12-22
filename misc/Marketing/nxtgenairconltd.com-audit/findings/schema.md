# Schema / Structured Data: nxtgenairconltd.com (2026-12-22)

Suggested Schema score: **52/100** (judgement, not a tool measurement). Sound architecture, undermined by placeholder and unverified business data.

## Detection
- 26 saved pages; all JSON-LD parses; no Microdata or RDFa. JSON-LD is in the server HTML.
- `@id` `https://nxtgenairconltd.com/#business` is defined on every page, so `provider`, `creator` and `publisher` references resolve. Service, FAQPage and BreadcrumbList nodes have no `@id` (not required).
- Live Rich Results Test not run (robots.txt currently disallows all).

## Validation per block
| Block | Pages | Result | Emitted by |
|---|---|---|---|
| HVACBusiness | all 26 pages | FAIL (data) | `platform/apps/website/src/app/layout.tsx:39-75, rendered at :88` |
| Service (service pages) | 5 | PASS with warnings (prices shown as exact) | `platform/apps/website/src/app/services/[slug]/page.tsx:66-85` |
| Service (area pages) | 12 | FAIL (City.postalCode invalid) | `platform/apps/website/src/app/areas/[slug]/page.tsx:57-67 (:66)` |
| BreadcrumbList | 25 (all except home) | PASS | `platform/apps/website/src/components/blocks/DetailHero.tsx:63-69; platform/apps/website/src/components/blocks/CmsPage.tsx:38-52` |
| FAQPage | 14 (home; /areas and 12 area pages share one set) | Info only | `platform/apps/website/src/components/blocks/DataBlocks.tsx:199-205; area pages via app/areas/[slug]/page.tsx:152` |
| ImageGallery (/our-work) | 1 | FAIL (contentLocation is a string; expects Place) | `platform/apps/website/src/components/blocks/ProjectsBlock.tsx:37-51 (:48)` |
| ImageGallery (case study) | 1 | PASS (no Google rich result) | `platform/apps/website/src/app/our-work/[slug]/page.tsx:82-99` |

Google rich-result relevance: BreadcrumbList and LocalBusiness (HVACBusiness) only. Service and ImageGallery have none; FAQPage is retired.

## Findings
### 1. [Critical] Placeholder address in HVACBusiness on all 26 pages
- Evidence: streetAddress 'Unit 1, Example Business Park', postalCode 'NG1 1AA'; same text in footer and contact page. hideStreet is false and layout.tsx:58 always emits postalCode.
- Fix: Hub -> Site settings -> Contact: hide street, clear street and postcode. Code: make postalCode conditional (layout.tsx:55-58) and confirm the settings validator allows an empty postcode; also fix addressLine at lib/cms/site-view.ts:29. Do before enabling indexing.

### 2. [High] Empty sameAs URLs
- Evidence: sameAs includes https://g.page/ and https://facebook.com/.
- Fix: Hub -> Site settings -> Social: clear both until real profile URLs exist (layout.tsx:69 already drops empty values).

### 3. [High] Unconfirmed opening hours and founding year in markup
- Evidence: openingHoursSpecification is placeholder; foundingDate '2012' unverified.
- Fix: Hub -> Site settings -> Hours / Trust: clear until Ian confirms (layout.tsx:52, 63-68).

### 4. [High] Unconfirmed trust claims in markup and copy
- Evidence: HVACBusiness.description says 'F-Gas certified' on all 26 pages; home FAQ answer asserts all engineers hold F-Gas certification; home/about show 'Rated 4.9 out of 5 by hundreds' plus REFCOM/NICEIC.
- Fix: Hub -> Site settings -> SEO description, and home/about page blocks: remove until evidenced. Publishing unsubstantiated ratings carries UK consumer-protection/ASA risk (not legal advice; have the client check).

### 5. [Medium] Invalid postalCode on City; compound place names
- Evidence: 12 area Service blocks put 'NG18, NG19' etc. on City.postalCode, which is not a City property. Names such as 'Arnold & Mapperley', 'Nottingham City', 'Derby (East)' are not place names.
- Fix: Remove the spread at areas/[slug]/page.tsx:66. Use real place names (split compounds) in layout.tsx:62 and services/[slug]/page.tsx:74.

### 6. [Medium] Unconfirmed areas in areaServed
- Evidence: Derby, Long Eaton, Grantham appear in HVACBusiness, service and area markup.
- Fix: Hub -> Areas: unpublish until Q-14 is answered.

### 7. [Medium] 'From' prices marked up as fixed prices
- Evidence: Pages say 'from GBP 1,600 - 2,200'; markup says price 1600.00.
- Fix: services/[slug]/page.tsx:77-82: use priceSpecification with minPrice/maxPrice when unit is 'from'.

### 8. [Low] ImageGallery contentLocation is a string
- Evidence: ProjectsBlock.tsx:48; value 'West BridgeFord' is also misspelt.
- Fix: Emit {'@type':'Place','name':...}; Hub -> Projects: correct to 'West Bridgford'.

### 9. [Low] No logo/image on HVACBusiness
- Evidence: site.logoUrl is empty; /brand/logo-stacked.jpg returns 200.
- Fix: Hub -> Site settings -> Identity: set logo.

### 10. [Low] Generic geo point
- Evidence: 52.9548,-1.1581 is a city-centre default; an SAB has no public premises.
- Fix: Hub: clear geo (layout.tsx:61 then omits it).

### 11. [Low] No WebSite node
- Evidence: Home page has no WebSite markup for the site name.
- Fix: Add WebSite (see fixes/01) on the home page.

### 12. [Info] FAQPage markup present (14 pages)
- Evidence: Google retired FAQ rich results on 7 May 2026. No SERP benefit; AI benefit unconfirmed. Area FAQ set is identical across /areas and area pages.
- Fix: Keep or remove; no action required. If kept, correct unverified answers (F-Gas, survey times, travel charges).

### 13. [Info] Self-serving AggregateRating path in code
- Evidence: layout.tsx:70-73 emits aggregateRating if Hub enables showRating; currently off. CMS snapshot holds ratingValue 4.9. Google does not show stars for self-serving LocalBusiness reviews.
- Fix: Keep showRating off; consider deleting the branch.

## Missing opportunities
- WebSite on home (site name)
- ImageObject/caption on case-study images (alt text missing on the sample)
- BlogPosting code exists (blog/[slug]/page.tsx:61-79) but 0 posts; when publishing, give Organization author a url, and prefer a named Person author
- VideoObject if job videos are embedded
- QAPage/HowTo: not recommended

## TO CONFIRM (kept out of fixes)
- Trading address: 'Unit 1, Example Business Park, NG1 1AA' is a placeholder (SAB: publish no street or postcode)
- Opening hours (Mon-Fri 8-6, Sat 9-2, Sunday emergencies) are placeholders
- Google Business Profile URL and Facebook URL (https://g.page/ and https://facebook.com/ are empty)
- foundingDate 2012 (in live JSON-LD) is unverified
- geo 52.9548,-1.1581 looks like a generic city-centre point; not a premises
- Coverage of Derby, Long Eaton and Grantham (Q-14)
- F-Gas, REFCOM, NICEIC accreditation claims (Q-13)
- 'Rated 4.9 out of 5 by hundreds of happy homeowners and businesses' visible on home and about, while the SEO strategy records 0 reviews on site
- Service prices (GBP 1,600 / 3,200 / 2,200 / 95 / 89) are published on the site but not confirmed by the owner in the audit context
- Company registration of 'NXTGEN Air Conditioning Ltd' (not checked against Companies House)

## Implementation notes
- `fixes/01-organization-schema.jsonld` REPLACES the block built in `layout.tsx` (do not add it alongside: duplicate `@id`). The WebSite node is for the home page.
- `fixes/02-service-installation-schema.jsonld` is the page-level pattern for `/services/installation`; keep its BreadcrumbList. Offers are omitted until prices are confirmed.
- The 01 areaServed list omits Derby, Long Eaton and Grantham; the other names come from the site's own area pages.
- Address carries locality, region and country only. Google lists `address` as required for LocalBusiness, so the Rich Results Test may warn about the missing street and postcode. Accept that rather than invent them.

Price pattern once confirmed:
```json
"offers": {"@type":"Offer","name":"Single room wall split","priceSpecification":{"@type":"PriceSpecification","minPrice":1600,"maxPrice":2200,"priceCurrency":"GBP"}}
```
