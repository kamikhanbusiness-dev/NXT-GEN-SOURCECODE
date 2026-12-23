# Google Business Profile: setup sheet (prepared 23 Dec 2026)

Everything to type into the profile, taken from the live website so the details match exactly. Items marked **[Ian]** need his answer first (see the message at the end).

Create it at <https://business.google.com/create>, signed in to **sales@nxtgenairconltd.com** (the business's own Google Workspace account, so the business keeps the profile whoever looks after it). That account must be the **Primary owner**. Afterwards, add the agency as **Manager** (Profile → ⋮ → Business Profile settings → People and access).

## 1. Profile fields

| Field | Enter exactly |
|---|---|
| Business name | `NXTGEN Air Conditioning` (no town or keywords: Google suspends profiles with keyword-stuffed names) |
| Primary category | `Air conditioning contractor` |
| Additional categories | `Air conditioning repair service`, `HVAC contractor` |
| Do you have a location customers can visit? | **No**. He works at customers' homes, so this is a service-area business. Google still asks for an address to verify him; it stays hidden. **[Ian]** Use his real base address. Never a virtual office, PO box or someone else's address. |
| Service areas (up to 20) | Nottingham · West Bridgford · Beeston · Arnold · Carlton · Hucknall · Mansfield · Newark-on-Trent · Southwell · Grantham. These match the indexable town pages on the site. Don't add Derby or Long Eaton until Ian confirms he covers them. |
| Phone | `07970 070021` (the same number as the website) |
| Website | `https://nxtgenairconltd.com/?utm_source=gbp&utm_medium=organic&utm_campaign=profile` |
| Appointment / booking link (if offered) | `https://nxtgenairconltd.com/get-a-quote?utm_source=gbp&utm_medium=organic&utm_campaign=quote_button` |
| Hours | **[Ian]** The website has none set either. Enter the same hours in Hub → Site settings → Opening hours so they match. |
| Opening date | **[Ian]** The month and year he started trading. |
| Description (max 750 characters) | See below |

Both links carry `utm_source=gbp`, so every enquiry from the profile shows in the Hub as **"Came from: Google Maps listing"**. That's how we measure the map pack.

### Description (608 characters, factual: no claims we can't show yet)

> NXTGEN Air Conditioning installs, services and repairs air conditioning for homes and businesses across Nottingham and Nottinghamshire, with jobs as far as Newark and Grantham. We fit wall-mounted split systems, multi-room systems with one or more outdoor units, floor-standing consoles and concealed ducted systems, working with Samsung, Daikin and Hitachi equipment. Every job starts with a free survey, and pipework is run neatly in trunking to match the house. Get an instant online estimate on our website, or call us to talk it through. See photos of our recent installations in Hucknall, West Bridgford, Newark and more.

Add a line about F-Gas/REFCOM certification **only** once Ian sends his certificate number.

## 2. Services (Edit services → add custom service)

Use the names from the website's service pages, so Google can match them to the site:

- Air conditioning installation: wall-mounted, multi-split, ducted and floor-console systems, sized for each room.
- Air conditioning servicing and maintenance: annual servicing to keep systems efficient, hygienic and within warranty.
- Air conditioning repairs: diagnosis and repair for all major brands, whoever installed it.
- Home air conditioning: bedrooms, lofts, home offices and conservatories.
- Commercial air conditioning: offices, shops, restaurants and server rooms.

## 3. Photos to upload

All are in `../ian-photos-2026-12-22/web/`. They're cropped, people and names are removed, and there's no location data. Upload the logo as the profile picture, then:

1. `claypole-samsung-windfree-bedroom.webp` (cover photo)
2. `claypole-outdoor-unit-patio.webp`
3. `west-bridgford-samsung-bedroom.webp`
4. `hucknall-samsung-sloped-ceiling.webp`
5. `long-bennington-samsung-landing.webp`
6. `annesley-two-outdoor-units.webp`
7. `samsung-floor-console.webp`
8. `daikin-bedroom.webp`
9. `gable-two-outdoor-units.webp`
10. `terrace-samsung-living-room.webp`

Google accepts JPG and PNG uploads. If it rejects WebP, convert with `sips -s format jpeg in.webp --out out.jpg` (built into macOS). After that, add 2–4 new job photos a week; regular photos are one of the easiest signals to keep up.

## 4. Verification

Google will most likely ask for a **video verification**: one unbroken clip showing that the business is real. Plan it with Ian:

- Start outside: the street name or a landmark near his base, then the van (signwritten if it is).
- Show the tools and equipment, and if possible a unit in its box or a job in progress.
- Show something with the business name on it (van, invoice, business card) and, if he's comfortable, him unlocking the van or storage.

It can take from a few days to a couple of weeks. Don't edit the name, address or category while verification is pending.

## 5. After it's verified

1. Copy the profile's share link and put it in **Hub → Site settings → Social → Google Business profile**. It then appears in the site's structured data (`sameAs`), which ties the website and the profile together for Google.
2. Get the **review link**: Profile → Ask for reviews. Send it to the nine customers whose jobs are on /our-work first. They already agreed to their photos being used.
3. Reviews: ask every happy customer, never pay or offer anything for a review, and don't filter who gets asked. Reply to every review, good or bad, within a few days.
4. Post one update a week: a finished job photo, the town and one line about the job.
5. Check that the website link still carries `utm_source=gbp`. Google sometimes rewrites it when you edit other fields.

## 6. Message to Ian (copy into WhatsApp)

> Hi Ian, next big step is getting you on Google Maps. That's where most people pick an air con company, and at the moment you're not there at all.
>
> I'll set it all up, I just need a few things from you:
>
> 1. Your base address. Google needs it to check you're real, but it **won't be shown** to anyone. Customers only see the towns you cover.
> 2. Your working hours, e.g. Mon–Fri 8–6, Sat 9–1.
> 3. When did you start the business (month and year)?
> 4. Are these the right towns? Nottingham, West Bridgford, Beeston, Arnold, Carlton, Hucknall, Mansfield, Newark, Southwell, Grantham. Do you do Derby or Long Eaton?
>
> Google will probably ask you to record a short video to prove the business is real: the street outside, your van and tools. I'll send you exactly what to film when it asks. 👍
