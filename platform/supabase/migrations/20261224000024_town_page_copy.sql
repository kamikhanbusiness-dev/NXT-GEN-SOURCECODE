-- Town page copy (SEO keyword pass, 24 Dec 2026): a local section for the five indexed towns still under 50%
-- unique text (Nottingham, Arnold, Carlton, Newark, Grantham). Source: scripts/content/source/area-pages.ts.
-- The website shows the intro's first paragraph in the hero and the rest as "Air conditioning in {town}".
-- Only where the intro is still exactly the seeded one, so Hub edits are kept. Safe to re-run.

update public.service_areas set intro = $x$From Victorian terraces in Sneinton to city-centre apartments in the Lace Market, we fit quiet, efficient split systems that suit Nottingham homes — including flats where outdoor unit space is tight.

### Homes and buildings across the city
- Victorian and Edwardian terraces in Sneinton, Sherwood, Forest Fields and Lenton: the outdoor unit usually sits in the back yard or on a rear wall, with a short pipe run into a back bedroom.
- Apartments in the Lace Market, the city centre and canal-side conversions: the outdoor unit may go on a balcony or in a shared plant area. Much of the Lace Market is a conservation area, and some warehouse conversions are listed.
- Shops, offices, restaurants and salons in the city centre: ceiling cassettes or ducted units keep the floor and walls clear.

### Living in a flat?
Most leases need the freeholder's or managing agent's permission before anything is fixed to the outside wall. Ask early. We can give you the outdoor unit's size, noise level and proposed position to send with your request.

### Booking a survey in the city centre
Tell us about parking, permits or loading restrictions when you book, so the survey and the installation day run on time.$x$, updated_at = now(), version = version + 1
where slug = $x$nottingham$x$ and deleted_at is null and intro = $x$From Victorian terraces in Sneinton to city-centre apartments in the Lace Market, we fit quiet, efficient split systems that suit Nottingham homes — including flats where outdoor unit space is tight.$x$;

update public.service_areas set intro = $x$Many semi-detached homes in Arnold and Mapperley have bedrooms that trap heat overnight. A single wall-mounted unit or a multi-split can cool every bedroom from one outdoor unit.

### Typical Arnold and Mapperley homes
- 1930s semis and bungalows around Daybrook, Redhill and Woodthorpe. Bungalows are often the simplest installs: the outdoor unit sits at ground level close to the room.
- Semis with a loft conversion or a hip-to-gable extension, where the top bedroom gets hottest. A multi-split can cool the loft and a second bedroom from one outdoor unit.
- Conservatories and garden rooms at the back, which swing from too hot in July to too cold in January. The same system heats them in winter.

### Before you book
Measure the rooms you want cooled, or use our online estimator with rough sizes. Note where the outdoor unit could go: a side passage or a back wall usually works best. If your road is in a conservation area, tell us at the survey and we'll plan the position with that in mind.$x$, updated_at = now(), version = version + 1
where slug = $x$arnold$x$ and deleted_at is null and intro = $x$Many semi-detached homes in Arnold and Mapperley have bedrooms that trap heat overnight. A single wall-mounted unit or a multi-split can cool every bedroom from one outdoor unit.$x$;

update public.service_areas set intro = $x$We install, service and repair air conditioning across Carlton, Gedling and Netherfield, for homes and the shops and offices along the high streets.

### Homes in Carlton, Gedling and Netherfield
- Terraced streets off Carlton Hill and in Netherfield, where a compact outdoor unit on the rear wall keeps the front of the house unchanged.
- Semi-detached and detached family homes in Gedling, often with a bedroom over the garage that runs warmer than the rest of the house.
- Newer estates built in the last few years: well insulated, so upstairs rooms hold the heat on summer evenings.

### Shops and businesses
The shops along Carlton Hill and the units on Colwick's industrial estates have different needs: a cassette for a shop floor, a wall unit for a small office, or dedicated cooling for a comms room that has to run all year. We survey the space and give a fixed price in writing.

### Postcodes
We cover the whole of NG4, including Colwick, and the parts of Mapperley next door.$x$, updated_at = now(), version = version + 1
where slug = $x$carlton$x$ and deleted_at is null and intro = $x$We install, service and repair air conditioning across Carlton, Gedling and Netherfield, for homes and the shops and offices along the high streets.$x$;

update public.service_areas set intro = $x$We cover the whole of Nottinghamshire, including Newark-on-Trent — homes, high-street shops and light-commercial units get the same fixed-price installs as Nottingham.

### Around Newark-on-Trent
We cover the town and the villages around it in NG24, including Balderton, Fernwood, Coddington, Farndon and Winthorpe.

### Period buildings in the town centre
Newark's centre around the Market Place is a conservation area with many listed buildings. Air conditioning there needs more planning: listed buildings need listed building consent for an outdoor unit, and a conservation area has stricter limits on units that face the road. We look at these limits at the survey and suggest positions out of sight, such as a rear yard or a flat roof.

### Newer homes
Estates in Fernwood and Balderton are built to modern insulation standards, which keeps heat in on hot days too. South-facing bedrooms and open-plan kitchens are usually the first rooms to overheat. A multi-split serves several rooms from one outdoor unit.

### Shops and small businesses
Retail units, cafés and offices in the town centre and on the business parks: wall-mounted or cassette systems, sized for the space and how many people use it.$x$, updated_at = now(), version = version + 1
where slug = $x$newark$x$ and deleted_at is null and intro = $x$We cover the whole of Nottinghamshire, including Newark-on-Trent — homes, high-street shops and light-commercial units get the same fixed-price installs as Nottingham.$x$;

update public.service_areas set intro = $x$We regularly work out to Grantham as part of our wider Nottinghamshire coverage — the same engineers, the same fixed prices, no travel surcharge on installs.

### Covering Grantham and nearby villages
Grantham is in Lincolnshire, about 40 minutes from Nottingham along the A52. We cover NG31, including Harrowby, Manthorpe, Earlesfield and Great Gonerby.

### Planning in Grantham
Planning applications in Grantham go to South Kesteven District Council, not a Nottinghamshire council. The permitted development rules for air conditioning that heats as well as cools are the same across England, so most houses don't need an application. The town centre has conservation areas with stricter rules for outdoor units.

### Grantham homes
- Victorian terraces near the town centre, with small back yards that suit a wall-mounted outdoor unit.
- Post-war semis and bungalows on the larger estates, often with a conservatory at the back.
- Newer estates on the edge of town, where loft rooms and south-facing bedrooms overheat first.

### Travel
There's no travel charge for installations in Grantham: you pay the same price as a customer in Nottingham.$x$, updated_at = now(), version = version + 1
where slug = $x$grantham$x$ and deleted_at is null and intro = $x$We regularly work out to Grantham as part of our wider Nottinghamshire coverage — the same engineers, the same fixed prices, no travel surcharge on installs.$x$;
