# NXTGEN website: go-live plan (from 22 Dec 2026)

Who does what: **You** = Aubair · **Ian** = the client · **Claude** = changes to the site and code.

## Done (22 Dec)
- [x] Site fixed and live; Google is allowed to index it (robots.txt open)
- [x] Search Console verified (Domain property via DNS TXT record)
- [x] Sitemap submitted: Success, 26 pages
- [x] Indexing requested: home, installation, servicing, repairs, nottingham, get-a-quote, contact, domestic, commercial, areas

## Day 2: Tue 23 Dec (You, 10 min)
Request indexing, one URL at a time:
- [ ] https://nxtgenairconltd.com/areas/west-bridgford
- [ ] https://nxtgenairconltd.com/areas/beeston
- [ ] https://nxtgenairconltd.com/areas/arnold
- [ ] https://nxtgenairconltd.com/areas/carlton
- [ ] https://nxtgenairconltd.com/areas/hucknall
- [ ] https://nxtgenairconltd.com/areas/mansfield
- [ ] Send Ian the WhatsApp message (fixes/06-message-to-ian.md), if not already sent

## Day 3: Wed 24 Dec (You, 10 min)
- [ ] https://nxtgenairconltd.com/areas/newark
- [ ] https://nxtgenairconltd.com/areas/southwell
- [ ] https://nxtgenairconltd.com/areas/grantham
- [ ] https://nxtgenairconltd.com/services
- [ ] https://nxtgenairconltd.com/about
- [ ] https://nxtgenairconltd.com/our-work
- [ ] Search Console → Settings → Users and permissions → add Ian as **Owner**
- [ ] Optional: bing.com/webmasters → Import from Google Search Console

## End of week 1: around 27 Dec (You → Claude)
- [ ] Screenshot Search Console → **Pages** and send it to Claude
- [ ] Claude fixes any page marked with an error (normal at first: "Discovered/Crawled – currently not indexed")
- [ ] Check the home page "Last crawl" date is after 22 Dec, so Google holds the new version

## Waiting on Ian (the biggest ranking factor)
Nothing below can be put live until Ian confirms it. Never publish guesses.
- [ ] **Google Business Profile**: create and verify (Ian's account; a postcard or video check can take 1–2 weeks)
- [ ] Real phone number, business address (or service-area only), opening hours
- [ ] Companies House number and registered office
- [ ] Accreditations with proof (F-Gas / REFCOM number, manufacturer approvals)
- [ ] Real reviews (from GBP), real job photos
- [ ] Is Derby / Long Eaton covered? (those pages are hidden from Google until confirmed)
- [ ] Privacy details: data retention period, ICO registration

**When answers arrive:** send them to Claude → added through a reviewed change → site and schema updated → request indexing again for the pages that changed.

## Weeks 2–4 (after GBP is live)
- [ ] Claude: link GBP from the site and schema; add real reviews and accreditations
- [ ] You/Ian: same name, address and phone on Bing Places, Apple Business Connect, Yell, Checkatrade, Facebook
- [ ] Ian: ask every recent customer for a Google review (target 10+ in the first month)
- [ ] Claude: GA4 analytics with a cookie consent banner
- [ ] Claude: content rewrites from the audit (S3–S5: stronger service and area pages)

## Ongoing (monthly, 15 min)
- [ ] Search Console → Performance: clicks, impressions, top searches
- [ ] Search Console → Pages: no new errors
- [ ] Add 1–2 new project case studies with photos (Our Work)
- [ ] Later: start the blog once there is real content to post

## Housekeeping
- [ ] Rotate the old migration tokens in ~/.nxtgen-migration.env
- [ ] Change the Hub password that was shared in chat
