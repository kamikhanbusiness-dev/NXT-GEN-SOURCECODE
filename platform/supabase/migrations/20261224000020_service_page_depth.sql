-- Service-page depth and town-page indexing (SEO audit, 24 Dec 2026). The seed (scripts/content/source/
-- service-pages.ts, launch-pages.ts) carries the same content; these statements were generated from that source.
--  1. Each service description gets its longer copy (how it works, what affects the price, common faults...),
--     appended to the original paragraph, only where the description is still the original text, so a Hub rewrite
--     is never overwritten.
--  2. 18 service FAQs (shown on /services/{slug}) in their own "Service questions" category, so they stay out of
--     the home and areas FAQ blocks. Added only if that service doesn't already have the same question.
--  3. Beeston, Mansfield and Southwell town pages: noindex until each has a real local job (templated, under 20%
--     unique text). Reversible in Hub → Service areas → SEO. Coverage is unchanged (still in areaServed).
-- Re-running changes nothing.

insert into public.faq_categories (name, slug, sort_order) values ('Service questions', 'services', 40)
on conflict (slug) where deleted_at is null do nothing;

update public.services set description = $x$We survey every room, calculate the real cooling load and recommend the smallest, quietest system that will do the job. Installs are usually completed in a single day with neat, colour-matched trunking and no mess left behind.

### How an installation works
- Get an instant estimate online in about two minutes, before you give us any details.
- Free survey: we measure each room, look at the windows, insulation and sun, and agree where the indoor and outdoor units will go.
- Your fixed price in writing, so you know the cost before any work starts.
- Installation day: the indoor unit goes up, the pipework and cable run to the outdoor unit, and the system is pressure-tested before it is filled and switched on.
- Handover: we show you the controls and explain what the manufacturer's warranty covers.

### What affects the price
- The size of unit each room needs, which depends on its size, glazing and how much sun it gets.
- The brand and model you choose.
- How far apart the indoor and outdoor units are, and the route the pipework has to take.
- Where the outdoor unit goes: on the ground, on a wall bracket or higher up the wall.
- How many rooms: a multi-split runs several indoor units from one outdoor unit.

### Systems we fit
Wall-mounted split systems for single rooms, multi-splits for several rooms, and ducted or ceiling cassette systems where you would rather not see the units, which suits offices and shops. Most of the recent jobs below are Samsung wall-mounted systems in bedrooms, lofts and living rooms around Nottingham, Hucknall, West Bridgford and Newark.$x$
where slug = $x$installation$x$ and deleted_at is null and description = $x$We survey every room, calculate the real cooling load and recommend the smallest, quietest system that will do the job. Installs are usually completed in a single day with neat, colour-matched trunking and no mess left behind.$x$;

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$How long does an air conditioning installation take?$x$, $x$Most single-room installs are finished in a day. Multi-room and commercial systems usually take two to four days. You'll get a clear timeline at the survey.$x$, 'published', 10
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$installation$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$How long does an air conditioning installation take?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Where does the outdoor unit go?$x$, $x$On the ground on a stand or pad, or on a wall bracket. It needs space for air to flow around it and a sensible pipe route to the indoor unit, and we agree the spot with you at the survey. On recent jobs we have put outdoor units on a patio, on brackets above a shed roof and high under the eaves.$x$, 'published', 20
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$installation$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Where does the outdoor unit go?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Can the same system heat my home in winter?$x$, $x$Yes. Every system we install can run in reverse, heating the room in winter as well as cooling it in summer.$x$, 'published', 30
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$installation$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Can the same system heat my home in winter?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Who is allowed to install air conditioning?$x$, $x$By law, anyone who installs air conditioning or works on its refrigerant must hold F-Gas certification. You are welcome to ask to see certification details before any work is booked.$x$, 'published', 40
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$installation$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Who is allowed to install air conditioning?$x$ and f.deleted_at is null);

update public.services set description = $x$A dirty system can use up to 30% more energy. Our service covers filter and coil cleaning, anti-bacterial treatment, refrigerant pressure checks and a full performance report.

### What a service includes
- Filters and coils cleaned.
- Anti-bacterial treatment.
- Refrigerant pressures checked.
- A written report on how the system is performing.

### How often to service
Once a year suits most homes. Systems that run hard, such as in shops, kitchens or server rooms, may need more frequent visits. Many manufacturers' warranties expect regular servicing, so check your warranty terms.

### Signs your system needs a service
- A musty smell when it starts up.
- Weaker airflow, or it takes longer to cool the room.
- Water dripping from the indoor unit.
- It sounds louder than it used to.$x$
where slug = $x$servicing$x$ and deleted_at is null and description = $x$A dirty system can use up to 30% more energy. Our service covers filter and coil cleaning, anti-bacterial treatment, refrigerant pressure checks and a full performance report.$x$;

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$How often should air conditioning be serviced?$x$, $x$Once a year for most homes. Systems that run for long hours, such as in shops, kitchens and server rooms, may need servicing more often.$x$, 'published', 10
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$servicing$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$How often should air conditioning be serviced?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Does servicing affect my warranty?$x$, $x$It can. Many manufacturers expect regular servicing as a condition of the warranty, so check the terms that came with your system. You get a written report after each service as a record.$x$, 'published', 20
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$servicing$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Does servicing affect my warranty?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Can I clean the filters myself?$x$, $x$Yes. The filters slide out of the indoor unit and can be rinsed and dried, which is worth doing every few weeks when it's in heavy use. A service goes further: it cleans the coils, treats the system and checks the refrigerant.$x$, 'published', 30
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$servicing$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Can I clean the filters myself?$x$ and f.deleted_at is null);

update public.services set description = $x$Fault codes, leaks, strange noises or no cooling at all — we carry common parts on the van so most faults are fixed on the first visit.

### Common faults
- Not cooling or heating properly: often a refrigerant leak, blocked filters or dirty coils.
- Water dripping from the indoor unit: usually a blocked condensate drain.
- A fault code flashing on the unit or remote.
- Ice on the pipework or the indoor unit.
- Rattling, buzzing or other new noises.

### Before you call
- Check the remote is set to cool or heat, and change its batteries.
- Check the isolator switch near the outdoor unit and the fuse or breaker.
- Take out and rinse the filters if they are dusty.
- Note any fault code shown, and the make and model if you can see them.

### How a repair visit works
We diagnose the fault on the first visit and tell you what's wrong and what the repair will cost before any further work. If there is a refrigerant leak we find and fix it before re-gassing, because topping up a leaking system only loses the refrigerant again.$x$
where slug = $x$repairs$x$ and deleted_at is null and description = $x$Fault codes, leaks, strange noises or no cooling at all — we carry common parts on the van so most faults are fixed on the first visit.$x$;

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Why is my air conditioning not cooling?$x$, $x$The most common causes are blocked filters, dirty coils, a refrigerant leak or a faulty sensor. Check the remote mode and clean the filters first; if it still isn’t cooling, book a repair.$x$, 'published', 10
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$repairs$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Why is my air conditioning not cooling?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Why is water dripping from my indoor unit?$x$, $x$Usually the condensate drain is blocked, so water that should drain away overflows from the unit. It can also happen when the filters are very dirty. Switch it off and book a repair to avoid damage to the wall or floor.$x$, 'published', 20
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$repairs$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Why is water dripping from my indoor unit?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Do you repair systems you didn’t install?$x$, $x$Yes. We diagnose and repair all major brands, whoever installed the system.$x$, 'published', 30
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$repairs$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Do you repair systems you didn’t install?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Can you re-gas my air conditioning?$x$, $x$Yes, once the leak has been found and fixed. Air conditioning is a sealed system, so if it needs refrigerant there is a leak somewhere, and re-gassing without fixing it only wastes the refrigerant.$x$, 'published', 40
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$repairs$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Can you re-gas my air conditioning?$x$ and f.deleted_at is null);

update public.services set description = $x$The same unit that keeps you cool in July can also warm the room in January, using far less electricity than plug-in heaters.

### The rooms we are asked about most
- Bedrooms that stay too warm to sleep in on summer nights.
- Loft conversions, which heat up fastest because they sit right under the roof. We fitted Samsung air conditioning in a loft bedroom in West Bridgford.
- Awkward rooms: we have fitted indoor units under a sloped ceiling in Woodthorpe and above a picture rail in a Nottingham home.
- Home offices, conservatories and extensions.

### Heating as well as cooling
Home air conditioning is an air-to-air heat pump. In summer it moves heat out of the room; in winter it runs in reverse and moves heat in. Because it moves heat rather than making it, it gives out more heat than the electricity it uses, which is why it costs far less to run than a plug-in heater.

### A tidy job
The pipework runs in trunking chosen to suit the wall: white indoors, and black outside where it needs to match the downpipes, as on our job in Claypole near Newark. The outdoor unit goes where it is out of the way, such as on a bracket under the eaves, as we did in Edwalton.$x$
where slug = $x$domestic$x$ and deleted_at is null and description = $x$The same unit that keeps you cool in July can also warm the room in January, using far less electricity than plug-in heaters.$x$;

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Is air conditioning noisy in a bedroom?$x$, $x$Modern indoor units have a quiet or night mode for sleeping, and we place the outdoor unit away from bedroom windows where we can. Ask us at the survey about the noise level of the model you are considering.$x$, 'published', 10
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$domestic$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Is air conditioning noisy in a bedroom?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Can one outdoor unit serve more than one room?$x$, $x$Yes. A multi-split system runs two or more indoor units from a single outdoor unit, so you can cool several bedrooms without several units on the outside wall.$x$, 'published', 20
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$domestic$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Can one outdoor unit serve more than one room?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Is air conditioning worth it for a loft conversion?$x$, $x$Lofts are usually the hottest rooms in the house in summer, so they are where air conditioning makes the biggest difference. It also heats the room in winter, which helps if the loft is hard to heat from the main system.$x$, 'published', 30
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$domestic$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Is air conditioning worth it for a loft conversion?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Do I need planning permission for home air conditioning?$x$, $x$Usually not, for a house in England, if the system heats as well as cools and the outdoor unit meets the MCS 020(a) noise standard and the size and position limits. Listed buildings need consent, and in a conservation area the outdoor unit can't go on a wall or roof that faces a road. We check this at the survey.$x$, 'published', 40
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$domestic$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Do I need planning permission for home air conditioning?$x$ and f.deleted_at is null);

update public.services set description = $x$We design and install systems for businesses of every size, with out-of-hours fitting to avoid disruption and planned maintenance contracts to keep everything running.

### Spaces we fit air conditioning in
- Offices and meeting rooms.
- Shops and showrooms.
- Restaurants, cafés and kitchens.
- Server and comms rooms that need cooling all year round.

### Choosing the right system
Ceiling cassettes sit flush in a suspended ceiling and spread air in four directions, so they suit open-plan offices and shops. Ducted systems hide everything above the ceiling with only grilles on show. Wall-mounted units are the simplest option for a single office or a small comms room. We recommend a system after surveying the space, how many people use it and what equipment gives off heat.

### Leak checks and records
Under the F-Gas regulations, larger systems must be checked for refrigerant leaks at set intervals, and the business must keep records of those checks. We carry out leak checks and keep the service records for you.$x$
where slug = $x$commercial$x$ and deleted_at is null and description = $x$We design and install systems for businesses of every size, with out-of-hours fitting to avoid disruption and planned maintenance contracts to keep everything running.$x$;

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$What type of air conditioning suits an office or shop?$x$, $x$Ceiling cassettes are the most common choice for open-plan offices and shops with a suspended ceiling. Ducted systems suit spaces where you want nothing on show, and wall-mounted units suit single offices and small rooms. We recommend one after a survey.$x$, 'published', 10
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$commercial$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$What type of air conditioning suits an office or shop?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$How much does commercial air conditioning cost?$x$, $x$A ceiling cassette system starts from £2,200 installed. The price depends on the size of the space, the number of units and the pipe routes, and you get a fixed price in writing after a free survey.$x$, 'published', 20
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$commercial$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$How much does commercial air conditioning cost?$x$ and f.deleted_at is null);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Does commercial air conditioning need leak checks?$x$, $x$Larger systems must be leak-checked at set intervals under the F-Gas regulations, with records kept. How often depends on how much refrigerant the system holds. We can tell you what applies to your system.$x$, 'published', 30
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$commercial$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Does commercial air conditioning need leak checks?$x$ and f.deleted_at is null);

-- ---------------------------------------------------------------- town pages without a local job yet
update public.service_areas set seo = seo || '{"noindex": true}'::jsonb
where slug in ('beeston', 'mansfield', 'southwell') and deleted_at is null
  and coalesce((seo->>'noindex')::boolean, false) = false;
