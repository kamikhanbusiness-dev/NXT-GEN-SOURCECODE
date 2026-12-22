# 05 · Claims to remove, replacement copy, and off-site profiles

Verified facts only. Anything marked **TO CONFIRM** stays off the site until Ian provides evidence.

## A. Remove now (before indexing is switched on)

| Claim on the live site | Where | Why | Replace with |
|---|---|---|---|
| "Rated 4.9 out of 5 by hundreds of happy homeowners and businesses" | Home, /about, /services | 0 reviews on site; no Google profile found. Seed value (site.ts:48, "4.9 from 214") | Nothing until real Google reviews exist. Then show the live count. |
| "1,500+ systems installed" | Home, /about | Seed placeholder (site.ts:44-49 "replace with real figures") | Remove, or Ian's real number |
| "12+ years" / "since 2012" / foundingDate 2012 | Home, /about, JSON-LD | Company incorporated 28 May 2025 (Companies House 16480819); earlier trading unconfirmed | Remove, or Ian's real trading history (e.g. "engineer since YYYY") |
| "F-Gas, REFCOM and NICEIC accredited" / "F-Gas certified" | Home, home meta description, area-description template, JSON-LD description, FAQ | Open question Q-13. NICEIC is an electrical body | Remove until Ian sends his F-Gas company certificate / REFCOM number (verifiable on the REFCOM register). Then name the scheme and number. |
| "Fully insured", "7 yrs warranty", "family business" | Various | Unconfirmed | Remove or confirm |
| "Unit 1, Example Business Park, NG1 1AA" | Footer, /contact, JSON-LD | Placeholder | "Serving Nottingham and Nottinghamshire" (service-area business, no street) |
| "Call 0115 000 0000" | /contact meta description | Dummy number | 07970 070021 (row in 04-titles-and-descriptions.csv) |
| Mon–Fri 8–6, Sat 9–2, Sun emergencies | Footer, /contact, JSON-LD | Placeholder | Ian's real hours (**TO CONFIRM**) |
| `g.page/` and `facebook.com/` links | Footer, sameAs | Empty | Remove; add the GBP link once it exists |
| Four "Team member" cards | /about | Placeholders | Ian's name and photo (**TO CONFIRM**: he agrees) |
| "Reviews" header link to `/#reviews` | Header | Anchor doesn't exist | Remove until reviews exist |
| "West BridgeFord" | Case study title, description, cards | Typo | "West Bridgford" |

## B. Replacement hero / trust strip (verified facts only)

> **Air conditioning installation, servicing and repairs across Nottingham and Nottinghamshire.**
> Instant online price, then a free survey. Call **07970 070021** or email sales@nxtgenairconltd.com.

Trust strip (only items that are true today):
- Instant price shown before you give your details
- Fixed price confirmed after a free survey
- Homes and businesses across Nottinghamshire, including Newark, Southwell and Grantham

Add once confirmed: F-Gas/REFCOM registration number · real Google rating and count · years trading · insurance.

## C. Off-site profiles

**Google Business Profile** (create or claim; service-area business, hide address)
- Name: `NXTGEN Air Conditioning` (no keywords added to the name)
- Primary category: Air conditioning contractor. Secondary: Air conditioning repair service, HVAC contractor. (Not "heat pump supplier": R-01 says he doesn't do heat pumps.)
- Service area: Nottingham, Mansfield, Newark-on-Trent, Southwell, Grantham, Hucknall, West Bridgford, Beeston, Arnold, Carlton (add Derby/Long Eaton only if Q-14 is confirmed)
- Phone: 07970 070021 · Website: https://nxtgenairconltd.com
- Description (≤750 chars): "NXTGEN Air Conditioning installs, services and repairs air conditioning for homes and businesses across Nottingham and Nottinghamshire, including Newark, Southwell and Grantham. Get an instant online price at nxtgenairconltd.com/get-a-quote, then a free survey and a fixed price. We fit wall-mounted, multi-split, ducted and cassette systems for bedrooms, lofts, home offices, shops and offices, and service and repair all major brands."
- Hours: **TO CONFIRM** (must match the site exactly)

**Instagram** (instagram.com/nxtgenairconltd): add `https://nxtgenairconltd.com` as the profile link and the same one-line description.

**Citations** (same name, phone and website everywhere; no street address unless Ian wants one public): Yell, Checkatrade or TrustATrader, Bing Places (import from GBP), Apple Business Connect, Cylex (fix the Beeston address it shows), 192.com, Nextdoor business page, and the REFCOM register once confirmed.

**Companies House consistency**: the register shows NXTGEN AIR CONDITIONING LIMITED, no. 16480819, registered office in Hucknall NG15. Confirm with Ian that this is his company, then show company name, number and registered office in the footer (a UK requirement for limited companies' websites).
