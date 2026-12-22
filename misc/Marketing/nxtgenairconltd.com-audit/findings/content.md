# Content quality, E-E-A-T and metadata: nxtgenairconltd.com (2026-12-22)

Corpus: 26 saved sitemap pages. Words are counted from `<main>` plus the streamed `S:` blocks, excluding header and footer.

## Suggested scores (internal model, not Google's)

| Measure | Score |
|---|---|
| Content Quality | 30/100 |
| On-Page SEO (content and metadata only) | 55/100 |
| E-E-A-T weighted | 21/100 |
| AI citation readiness | 30/100 |

| E-E-A-T factor | Score | Basis |
|---|---|---|
| Experience (20%) | 25 | One real project photo, one 87-word case study |
| Expertise (25%) | 35 | Plain, sensible copy; no named expert, little technical depth |
| Authoritativeness (25%) | 15 | No verifiable accreditations, reviews or external recognition shown |
| Trustworthiness (30%) | 10 | Unsupported rating, dummy phone and address, no legal pages |

AI citation readiness: direct-answer FAQs and "from" prices help; hidden FAQ answers, unverifiable claims, thin pages and placeholder business details hurt.

## Findings

### C1 [Critical] Review rating claim with no reviews behind it (Content Quality)

Evidence: Home, About and Services show "Google reviews: Rated 4.9 out of 5 by hundreds of happy homeowners and businesses". SEO-STRATEGY.md records 0 reviews on site and Google count unknown. The text comes from developer placeholder data (scripts/content/source/content.ts:162; site.ts:48 rating 4.9/214 under the comment "replace with real figures"). The "Reviews" nav link points to /#reviews and no element with id="reviews" exists. No AggregateRating JSON-LD is emitted.

Fix: Delete the "Google reviews" feature card in the Hub (home, about, services blocks) and hide the Reviews nav link until real reviews exist. Publishing invented reviews or ratings is a UK consumer-law risk (DMCC Act 2024) as well as a QRG deception signal.

### C2 [Critical] Dummy phone number in the Contact meta description (Content Quality)

Evidence: /contact description ends "Call 0115 000 0000". Every other page uses 07970 070021.

Fix: Hub -> Website -> Pages -> Contact -> SEO description. Use the CSV row. Fix before indexing is turned on.

### C3 [Critical] Unconfirmed accreditations and experience figures published as fact (Content Quality)

Evidence: "F-Gas Certified, REFCOM Registered, NICEIC Approved, Fully Insured" (About), "F-Gas, REFCOM and NICEIC accredited" (home, about, services), footer on every page "fully insured and F-Gas certified", home meta, 13 area descriptions, JSON-LD description, FAQ "All of our engineers hold F-Gas certification". "12+ years", "1,500+ systems", "7 yrs warranty" match placeholder seed data (supabase/seed.sql:73; site.ts:44-49). No certificate numbers anywhere.

Fix: Get proof from Ian (Q-13). Publish only what he holds, with registration numbers and register links; remove the rest, including figures. Also change the hard-coded fallback at apps/website/src/app/areas/[slug]/page.tsx:32.

### C4 [Critical] No privacy policy, terms or cookie policy; footer and form link to /contact (Content Quality)

Evidence: Footer "Terms & Conditions", "Privacy Policy", "Cookie Policy" all link to /contact; the contact form consent "privacy policy" also links to /contact. /privacy-policy and /terms return HTTP 200 with NEXT_HTTP_ERROR_FALLBACK;404 and noindex (soft 404, fetched 2026-12-22). "Price Promise" links to /get-a-quote. No company number or registered office is shown.

Fix: Hub -> Website -> Pages: publish privacy, cookie and terms pages and link them. Remove "Price Promise" unless one exists. Add company number and registered office (UK trading disclosure rules; TO CONFIRM, mindful that Ian works from home).

### C5 [High] Placeholder team cards; no named owner or engineer (Content Quality)

Evidence: About "Meet The Team" shows four avatar icons each labelled "Team member" (generate-content-seed.ts:370-373). Ian is never named. No author or bio anywhere.

Fix: Replace with Ian: name, photo, qualifications, how long he has fitted air conditioning. Delete the other cards unless those people exist. Check "our team" and "our own certified engineers" wording against the real headcount.

### C6 [High] Almost no first-hand evidence (Content Quality)

Evidence: One photo (IMG_3492.webp) reused on home, /our-work and the one case study. 0 images on service, area and About pages (area heroes use a map illustration). Case study is 87 words: "Another tidy installation by the NXTGEN Air Conditioning team". No testimonials. Blog has 0 posts.

Fix: Hub -> Our Work: 5-10 real jobs with 3+ photos, town, problem, system model, kW, duration, customer quote with permission. 200-400 words each. Add real photos to service and area pages with descriptive alt text.

### C7 [High] Service pages are very thin (Content Quality)

Evidence: Main-content words: installation 195, repairs 161, servicing 160, domestic 152, commercial 150 (floor 800; word count is a coverage proxy, not a ranking factor). Missing process, what is included, timescales, brands, warranty terms, FAQs and photos.

Fix: Hub -> Content -> Services: add process, inclusions and exclusions, price factors, brands, warranty, 4-6 service-specific FAQs, one real job. Aim for complete coverage, roughly 700-900 words.

### C8 [High] 13 area pages are largely the same page (Content Quality)

Evidence: Main content 231-254 words (floor 500-600). Only 12-20% of each page is unique (one intro sentence, three bullets, postcodes, drive time). Pairwise 5-word-shingle Jaccard 0.51-0.62 (mean 0.56). Same service cards, same three FAQs, same CTA. No local job, photo or quote. Risk of being treated as doorway pages.

Fix: Keep and deepen Nottingham, Mansfield, West Bridgford, Beeston, Arnold first (real job, town FAQ, villages, housing and premises detail, 500-800 words). Consider unpublishing or noindexing areas with no local proof. The "Local Questions" list is shared (getFaqs("areas")), so town FAQs need a code change in areas/[slug]/page.tsx.

### C9 [High] Cross-page facts contradict each other (Content Quality)

Evidence: See fact_contradictions.

Fix: Settle each with Ian, then set once in Hub -> Site settings.

### M1 [High] "West BridgeFord" typo (On-Page SEO)

Evidence: Case study title, meta description, location field, home and our-work cards, and ImageGallery contentLocation.

Fix: Hub -> Our Work -> project location: "West Bridgford".

### C10 [Medium] FAQ answers mostly absent from the HTML (Content Quality)

Evidence: Home has 6 questions and area pages 3, but only the first answer is in the DOM; the others appear in FAQPage JSON-LD and the script payload only (closed accordion unmounted). Home answers on install time, planning, heating, noise and certification are not readable text for non-JS crawlers.

Fix: Keep accordion content mounted and hidden with CSS (forceMount) or use <details>.

### C11 [Medium] Unsourced or absolute claims (Content Quality)

Evidence: "A dirty system can use up to 30% more energy" (no source), "Every system we install is ... A+++ energy efficient", indoor units "as low as 19dB", "most faults are fixed first time", "Fixed price guarantee", finance options and PayPal badge (FCA permission needed for credit broking: TO CONFIRM).

Fix: Cite a source or soften; "every system A+++" should name the models it applies to; remove finance and payment badges unless offered.

### C12 [Medium] Page bodies streamed outside <main> (Content Quality)

Evidence: Service, area and case-study pages ship a skeleton inside <main>; content arrives in <div hidden id="S:1"> and is swapped by script. page_checks.py reads 8 words. Googlebot renders JS so impact there is low; non-JS AI crawlers may treat it as hidden or secondary. The content is present in the HTML.

Fix: Lower priority: prerender params so content is emitted in place (remove the Suspense fallback for known slugs).

### M2 [Medium] Seven titles exceed 60 characters (On-Page SEO)

Evidence: our-work 80, areas 74, case study 74, installation 66, commercial 64, get-a-quote 63, services 62 (Arnold 61 is marginal).

Fix: Use fixes/04-titles-and-descriptions.csv. fullTitle() (lib/cms/metadata.ts) appends " | NXTGEN Air Conditioning" unless the title contains "NXTGEN Air Conditioning"; every proposed title contains it, so paste as written.

### M3 [Medium] Service descriptions are short, and two titles omit "air conditioning" (On-Page SEO)

Evidence: Service descriptions 68-85 chars (the page summary reused). Titles "Repairs & Breakdowns Nottingham" and "Servicing & Maintenance Nottingham" do not say air conditioning.

Fix: Set SEO title and description per service in Hub (CSV rows).

### M4 [Medium] Blog and Our Work descriptions over-promise (On-Page SEO)

Evidence: /blog promises buying guides and running costs; 0 posts. /our-work describes photos of homes and businesses; one domestic job.

Fix: Use CSV rows; noindex /blog until the first post.

### M5 [Low] Brand repeated in three descriptions; area descriptions share one code template (On-Page SEO)

Evidence: metadata_template.py: site_risk low, templated_ratio 0.0, no shared CTA phrase; brand-suffix flag on /about, /contact, case study; description-echoes-title on case study. The script does not flag the 13 area descriptions, but they come from one string at areas/[slug]/page.tsx:31-32.

Fix: CSV rows give each town its own description.

## Cross-page fact contradictions (fact_contradictions)

- **Experience and founding year:** JSON-LD foundingDate 2012 and About meta "since 2012" (14 years at audit date) vs "12+ Years' experience" on home and about. 2012 itself is placeholder data.
- **Phone number:** /contact meta 0115 000 0000 vs 07970 070021 everywhere else.
- **County coverage:** Grantham is in Lincolnshire but described as "part of our wider Nottinghamshire coverage"; /areas intro says "Nottinghamshire plus parts of Derbyshire" and omits Lincolnshire.
- **Coverage list:** /areas meta lists 9 places and omits Newark, Southwell, Grantham, which have pages.
- **Address:** Visible address "Unit 1, Example Business Park, NG1 1AA" (footer, contact, JSON-LD) is a placeholder; the business is a service-area business with no premises.
- **Opening hours:** Visible hours include Sunday emergency call-outs; JSON-LD has no Sunday entry. All hours are placeholders.
- **Reviews:** "Hundreds" of reviewers vs 0 reviews on site; seed data says 214.
- **Social links:** JSON-LD sameAs and footer use bare https://g.page/ and https://facebook.com/.

## Depth and readability

Copy is short-sentence, plain English and readable; no formal readability index was computed. `content_quality.py` found no filler or AI-typical phrasing (advisory only, not an authorship test); overall_quality 81-90. Its "repetitive" flag on /get-a-quote reflects the duplicated desktop/mobile estimator markup.

| Page | Words | Title chars | Description chars |
|---|---|---|---|
| about | 309 | 34 | 113 |
| areas | 617 | 74 | 138 |
| areas__arnold | 246 | 61 | 133 |
| areas__beeston | 232 | 50 | 117 |
| areas__carlton | 243 | 60 | 127 |
| areas__derby | 240 | 55 | 134 |
| areas__grantham | 238 | 51 | 119 |
| areas__hucknall | 239 | 51 | 119 |
| areas__long-eaton | 244 | 53 | 121 |
| areas__mansfield | 231 | 52 | 126 |
| areas__newark | 233 | 49 | 117 |
| areas__nottingham | 254 | 58 | 150 |
| areas__southwell | 236 | 52 | 120 |
| areas__west-bridgford | 245 | 57 | 124 |
| blog | 76 | 58 | 98 |
| contact | 123 | 36 | 122 |
| get-a-quote | 345 | 63 | 97 |
| home | 737 | 53 | 154 |
| our-work | 81 | 80 | 120 |
| our-work__loft-bedroom-air-conditioning | 87 | 74 | 120 |
| services | 553 | 62 | 129 |
| services__commercial | 150 | 64 | 68 |
| services__domestic | 152 | 58 | 80 |
| services__installation | 195 | 66 | 85 |
| services__repairs | 161 | 57 | 69 |
| services__servicing | 160 | 60 | 80 |

No freshness signals on service or area pages (no visible dates); the case study carries dateModified 2026-12-03 and "Completed October 2026".

Keyword use is natural, with no stuffing seen. Area and service targeting matches the keyword map in platform/docs/SEO-STRATEGY.md.

## TO CONFIRM with Ian

- F-Gas, REFCOM, NICEIC registration numbers and insurance
- Founding year, years of experience, systems installed, warranty terms
- Any real Google reviews and Business Profile
- Owner surname/photo/qualifications and real headcount
- Opening hours and emergency call-outs
- Coverage of Derby, Long Eaton, Grantham
- Finance, PayPal, price promise, "family business"
- Company number and registered office

## Fix kit

`fixes/04-titles-and-descriptions.csv`: 26 rows, every title 60 characters or fewer, every description 155 or fewer, re-checked with metadata_template.py (no flags). Some descriptions keep on-site service wording that Ian should still confirm. The Derby, Long Eaton and Grantham rows depend on Q-14.

Order of work: C2, C1, C3, C4 before indexing is switched on; then C5, C6, M1; then C7 and C8.

Not checked: visual review of the photo, live Google reviews, Business Profile, external mentions (no API access).
