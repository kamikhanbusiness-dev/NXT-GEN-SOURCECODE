# Fix kit: nxtgenairconltd.com (audit 2026-12-22)

Deploy in this order. Nothing here has been deployed; the codebase was not changed.

| # | File | Goes where | Ready? |
|---|---|---|---|
| 1 | `05-copy-and-offsite.md` §A | Hub (Site settings, Pages, Home blocks) + `platform/scripts/content/source/site.ts`, `content/cms-snapshot.json` seeds | Remove-now items are ready; replacements wait on TO CONFIRM |
| 2 | `04-titles-and-descriptions.csv` | Hub → SEO for each page (`lib/cms/metadata.ts` appends the brand only when missing; every proposed title already has it) | Ready (Derby / Long Eaton rows only if Q-14 is confirmed) |
| 3 | `01-organization-schema.jsonld` | Replaces the HVACBusiness block in `platform/apps/website/src/app/layout.tsx:39-75`; make `postalCode` and `geo` conditional (`:58`, `:61`) | Ready apart from hours and GBP `sameAs` (left out on purpose) |
| 4 | `02-service-installation-schema.jsonld` | Pattern for `app/services/[slug]/page.tsx:66-85` | Ready |
| 5 | `03-robots-or-llms.txt` | Launch: set `NXTGEN_ALLOW_INDEXING=true` on Vercel → redeploy. Optional `public/llms.txt` | Ready; training-bot opt-out is the owner's choice |
| 6 | `05-copy-and-offsite.md` §C | Google Business Profile, Instagram, citations | Hours TO CONFIRM |

## Verify after deploying
```bash
curl -s https://nxtgenairconltd.com/robots.txt            # Allow: / and Sitemap line
curl -s https://nxtgenairconltd.com/ | grep -c "Example Business Park\|0115 000 0000\|4.9 out of 5"   # expect 0
curl -s -o /dev/null -w '%{http_code}\n' https://nxtgenairconltd.com/areas/xyz   # expect 404 once soft-404 fix lands
```
Then run the Rich Results Test on `/`, `/services/installation` and `/areas/mansfield`, and submit `sitemap.xml` in Search Console.

## TO CONFIRM with Ian
- F-Gas company certificate / REFCOM number (NICEIC: probably remove; it's an electrical scheme)
- Trading history before May 2025 (for any "years" claim); number of installs; insurance; warranty length
- Real opening hours (site and GBP must match)
- Does a Google Business Profile exist? Facebook page, or remove the link
- Derby and Long Eaton coverage (Q-14). Grantham, Newark and Southwell were confirmed 2026-12-17 (R-14)
- Companies House 16480819: is this his company? OK to show number and registered office?
- His name and photo on /about; "family business"
- Final logo (R-09 says the logo is still outstanding; the schema uses `/brand/logo-stacked.jpg`)
