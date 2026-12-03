-- Development seed. Mirrors the current nxt-gen prototype content (placeholders included)
-- so the landing page renders identically when switched to the API. Not for production.

-- Pages, menus and site settings come from seed-content.sql (the CMS replaced landing_pages/landing_sections).

-- Services --------------------------------------------------------------------
insert into public.service_categories (id, name, slug, sort_order) values
  ('00000000-0000-4000-8000-000000000101', 'Installation', 'installation', 10),
  ('00000000-0000-4000-8000-000000000102', 'Aftercare', 'aftercare', 20);

insert into public.services (id, category_id, slug, name, summary, description, icon, benefits, is_featured, status, sort_order) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', 'installation', 'Air Conditioning Installation',
   'Wall-mounted, multi-split, ducted and cassette systems, sized properly for each room.',
   'We survey every room, calculate the real cooling load and recommend the smallest, quietest system that will do the job.',
   'snowflake', '{"Free home survey & heat-load calculation","Most homes fitted in one day","A+++ energy-efficient units"}', true, 'active', 10),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000102', 'servicing', 'Servicing & Maintenance',
   'Annual servicing that keeps your system efficient, hygienic and within warranty.',
   'A dirty system can use up to 30% more energy. Our service covers filter and coil cleaning, anti-bacterial treatment and refrigerant pressure checks.',
   'gauge', '{"Keeps your warranty valid","Lower running costs","Cleaner, healthier air"}', true, 'active', 20),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000102', 'repairs', 'Repairs & Breakdowns',
   'Fast diagnosis and repair for all major brands, whoever installed it.',
   'Fault codes, leaks, strange noises or no cooling at all: most faults are fixed on the first visit.',
   'wrench', '{"Same or next-day call-outs","All major brands repaired","Leak detection & re-gas"}', false, 'active', 30),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000101', 'domestic', 'Home Air Conditioning',
   'Bedrooms, lofts, home offices and conservatories that stay comfortable all year.',
   'Quiet, efficient systems for every room in the house.',
   'home', '{"Whisper-quiet bedroom units","Smart Wi-Fi control","Discreet, tidy installs"}', false, 'active', 40),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000101', 'commercial', 'Commercial Air Conditioning',
   'Offices, shops, restaurants and server rooms across Nottinghamshire.',
   'Systems for businesses of every size, with out-of-hours fitting and planned maintenance contracts.',
   'building', '{"Out-of-hours installation","TM44 & F-Gas compliance","Server & comms room cooling"}', false, 'active', 50);

insert into public.service_pricing (service_id, tier_code, name, unit, amount_minor, max_amount_minor, is_default, sort_order, effective_from, features) values
  ('00000000-0000-4000-8000-000000000201', 'single-room', 'Single room wall split', 'from', 160000, 220000, true, 10, '2026-01-01', '{"2.0–3.5 kW unit","Up to 3 m pipe run"}'),
  ('00000000-0000-4000-8000-000000000201', 'multi-split-2', '2-room multi-split', 'from', 320000, 420000, false, 20, '2026-01-01', '{"One outdoor unit","Two indoor heads"}'),
  ('00000000-0000-4000-8000-000000000202', 'annual-service', 'Annual service', 'fixed', 9500, null, true, 10, '2026-01-01', '{"Filter & coil clean","Performance report"}'),
  ('00000000-0000-4000-8000-000000000203', 'call-out', 'Diagnostic call-out', 'fixed', 8900, null, true, 10, '2026-01-01', '{"First hour included"}'),
  ('00000000-0000-4000-8000-000000000204', 'single-room', 'Single room', 'from', 160000, 220000, true, 10, '2026-01-01', '{}'),
  ('00000000-0000-4000-8000-000000000205', 'cassette', 'Ceiling cassette', 'from', 220000, 320000, true, 10, '2026-01-01', '{}');

insert into public.service_discounts (service_id, name, kind, value, valid_from, valid_to, priority) values
  ('00000000-0000-4000-8000-000000000202', 'Winter servicing offer', 'percent', 10, '2026-11-01', '2027-03-01', 10);

-- Areas + coverage ------------------------------------------------------------
insert into public.service_areas (id, kind, name, slug, sort_order) values
  ('00000000-0000-4000-8000-000000000300', 'region', 'Nottinghamshire', 'nottinghamshire', 0);
insert into public.service_areas (parent_id, kind, name, slug, postcode_prefixes, intro, sort_order) values
  ('00000000-0000-4000-8000-000000000300', 'city', 'Nottingham City', 'nottingham', '{NG1,NG2,NG3,NG5,NG7,NG8}', 'City-centre apartments to Victorian terraces.', 10),
  ('00000000-0000-4000-8000-000000000300', 'zone', 'West Bridgford', 'west-bridgford', '{NG2}', 'Loft conversions and south-facing extensions.', 20),
  ('00000000-0000-4000-8000-000000000300', 'zone', 'Beeston', 'beeston', '{NG9}', 'Home offices, rentals and small businesses.', 30),
  ('00000000-0000-4000-8000-000000000300', 'zone', 'Arnold & Mapperley', 'arnold', '{NG5,NG3}', 'Bedroom cooling for semi-detached homes.', 40),
  ('00000000-0000-4000-8000-000000000300', 'zone', 'Long Eaton', 'long-eaton', '{NG10}', 'Conservatories and garden rooms.', 50);

insert into public.service_area_coverage (service_id, area_id)
select s.id, a.id from public.services s cross join public.service_areas a where a.kind <> 'region';

-- Testimonials / FAQs / statistics -------------------------------------------
insert into public.testimonials (author_name, location, quote, rating, is_featured, is_published, sort_order) values
  ('Sarah M.', 'West Bridgford', 'Our loft bedroom was unbearable in summer. The team finished in a day and it''s whisper quiet at night.', 5, true, true, 10),
  ('James P.', 'Nottingham City Centre', 'Great communication from quote to install. The online estimate was spot on with the final price.', 5, true, true, 20),
  ('Priya K.', 'Beeston', 'They worked over a weekend so we didn''t lose a single appointment. Highly recommend.', 5, false, true, 30);

insert into public.faq_categories (id, name, slug, sort_order) values
  ('00000000-0000-4000-8000-000000000401', 'General', 'general', 10),
  ('00000000-0000-4000-8000-000000000402', 'Pricing', 'pricing', 20);
insert into public.faqs (category_id, question, answer, status, sort_order) values
  ('00000000-0000-4000-8000-000000000402', 'How much does air conditioning cost in Nottingham?', 'A single wall-mounted system typically costs from £1,600 fully installed. Use our online estimator for a tailored price.', 'published', 10),
  ('00000000-0000-4000-8000-000000000401', 'How long does installation take?', 'Most single-room installations are completed in one day. Multi-room and commercial systems usually take two to four days.', 'published', 20),
  ('00000000-0000-4000-8000-000000000401', 'Do I need planning permission?', 'Most domestic installations fall under permitted development. Listed buildings and conservation areas may need consent.', 'published', 30),
  ('00000000-0000-4000-8000-000000000401', 'Is air conditioning noisy?', 'Modern indoor units run as low as 19dB on night mode.', 'published', 40);

insert into public.statistics (key, label, value, prefix, suffix, source, metric, sort_order) values
  ('installs', 'Systems installed', 1500, '', '+', 'manual', null, 10),
  ('years', 'Years experience', null, '', '', 'computed', 'years_since:2012', 20),
  ('rating', 'Average rating', null, '', '/5', 'computed', 'average_rating', 30),
  ('reviews', 'Verified reviews', null, '', '', 'computed', 'approved_reviews_count', 40);

-- The website's quotation form (key "quote") is created by migration 20261203000012.
