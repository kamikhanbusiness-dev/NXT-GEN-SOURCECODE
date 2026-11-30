-- Development seed. Mirrors the current nxt-gen prototype content (placeholders included)
-- so the landing page renders identically when switched to the API. Not for production.

-- Landing page + sections -----------------------------------------------------
insert into public.landing_pages (id, slug, title, seo_draft, seo_published, status, published_at) values
  ('00000000-0000-4000-8000-000000000001', 'home', 'Home',
   '{"title":"Air Conditioning Nottingham | NXTGEN Air Conditioning","description":"Air conditioning installation, servicing and repairs across Nottinghamshire. Instant online estimate."}',
   '{"title":"Air Conditioning Nottingham | NXTGEN Air Conditioning","description":"Air conditioning installation, servicing and repairs across Nottinghamshire. Instant online estimate."}',
   'published', now());

insert into public.landing_sections (page_id, key, section_type, sort_order, draft, published, published_at)
select '00000000-0000-4000-8000-000000000001', s.key, s.type, s.ord, s.doc, s.doc, now()
from (values
  ('hero', 'hero', 10, '{"eyebrow":"Nottingham air conditioning specialists","title":"Cool, quiet comfort, fitted in a day","subtitle":"Installation, servicing and repairs for homes and businesses across Nottinghamshire.","ctas":[{"label":"Get an instant estimate","href":"/get-a-quote","variant":"primary"},{"label":"Call us","href":"tel:01150000000","variant":"secondary"}],"media":{"kind":"scene","name":"hero"}}'::jsonb),
  ('services', 'services', 20, '{"title":"Our services","subtitle":"Everything from a single bedroom unit to full commercial systems."}'::jsonb),
  ('brands', 'brands', 25, '{"title":"Brands we fit","items":["Samsung","Daikin","Mitsubishi","Hitachi"]}'::jsonb),
  ('stats', 'statistics', 30, '{"title":"Trusted locally"}'::jsonb),
  ('testimonials', 'testimonials', 40, '{"title":"What our customers say"}'::jsonb),
  ('faq', 'faq', 50, '{"title":"Frequently asked questions","categorySlug":"general"}'::jsonb),
  ('cta', 'cta', 60, '{"title":"Ready for a cooler summer?","subtitle":"Get a price in under two minutes.","ctas":[{"label":"Start your estimate","href":"/get-a-quote","variant":"primary"}]}'::jsonb)
) as s(key, type, ord, doc);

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

-- Quotation form + published version 1 -----------------------------------------
insert into public.quotation_forms (id, key, name, description) values
  ('00000000-0000-4000-8000-000000000501', 'quote', 'Get a quote', 'Main quotation request form');

insert into public.quotation_form_fields (form_id, key, label, type, placeholder, options, validation, conditions, maps_to, width, sort_order, is_published) values
  ('00000000-0000-4000-8000-000000000501', 'full_name', 'Full name', 'text', 'Jane Smith', '[]', '{"required":true,"maxLength":120}', null, 'customer_name', 'half', 10, true),
  ('00000000-0000-4000-8000-000000000501', 'email', 'Email', 'email', 'jane@example.com', '[]', '{"required":true}', null, 'email', 'half', 20, true),
  ('00000000-0000-4000-8000-000000000501', 'phone', 'Phone', 'phone', '07…', '[]', '{"required":true}', null, 'phone', 'half', 30, true),
  ('00000000-0000-4000-8000-000000000501', 'postcode', 'Postcode', 'postcode', 'NG1 1AA', '[]', '{"required":true}', null, 'postcode', 'half', 40, true),
  ('00000000-0000-4000-8000-000000000501', 'service', 'What do you need?', 'select', '', '[{"value":"installation","label":"New installation"},{"value":"servicing","label":"Servicing"},{"value":"repairs","label":"Repair"}]', '{"required":true}', null, 'service_id', 'full', 50, true),
  ('00000000-0000-4000-8000-000000000501', 'rooms', 'How many rooms?', 'number', '', '[]', '{"required":true,"min":1,"max":20,"step":1}', '{"mode":"all","rules":[{"field":"service","op":"eq","value":"installation"}]}', null, 'half', 60, true),
  ('00000000-0000-4000-8000-000000000501', 'property_type', 'Property type', 'radio', '', '[{"value":"house","label":"House"},{"value":"flat","label":"Flat"},{"value":"commercial","label":"Commercial"}]', '{"required":true}', null, null, 'half', 70, true),
  ('00000000-0000-4000-8000-000000000501', 'preferred_date', 'Preferred survey date', 'date', '', '[]', '{"minDate":"today"}', null, null, 'half', 80, true),
  ('00000000-0000-4000-8000-000000000501', 'photos', 'Photos of the room (optional)', 'file', '', '[]', '{"maxFiles":3,"maxFileSizeMb":8,"accept":["image/jpeg","image/png","image/heic"]}', null, null, 'full', 90, false),
  ('00000000-0000-4000-8000-000000000501', 'message', 'Anything else?', 'textarea', '', '[]', '{"maxLength":2000}', null, 'message', 'full', 100, true),
  ('00000000-0000-4000-8000-000000000501', 'consent', 'I agree to be contacted about my enquiry', 'checkbox', '', '[]', '{"required":true}', null, null, 'full', 110, true);

with fields as (
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'key', key, 'label', label, 'type', type, 'placeholder', nullif(placeholder, ''), 'helpText', nullif(help_text, ''),
           'options', case when jsonb_array_length(options) > 0 then options end, 'validation', validation,
           'conditions', conditions, 'mapsTo', maps_to, 'width', width)) order by sort_order) as list
    from public.quotation_form_fields
   where form_id = '00000000-0000-4000-8000-000000000501' and is_published
), doc as (
  select jsonb_build_object('formKey', 'quote', 'versionNo', 1, 'title', 'Get a quote',
                            'description', 'Main quotation request form',
                            'successMessage', 'Thanks! We will be in touch shortly.', 'fields', list) as schema
    from fields
)
insert into public.quotation_form_versions (id, form_id, version_no, schema, checksum, changelog)
select '00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000501', 1, schema,
       encode(sha256(convert_to(schema::text, 'UTF8')), 'hex'), 'Initial version'
  from doc;

update public.quotation_forms set current_version_id = '00000000-0000-4000-8000-000000000601'
 where id = '00000000-0000-4000-8000-000000000501';

-- Bookable survey slots for the next 14 weekdays, 09:00 and 13:00 London time ------
insert into public.availability_slots (resource_key, starts_at, ends_at)
select 'team-1',
       (d::date + t) at time zone 'Europe/London',
       (d::date + t + interval '3 hours') at time zone 'Europe/London'
  from generate_series(current_date + 1, current_date + 20, interval '1 day') d
 cross join (values (time '09:00'), (time '13:00')) as times(t)
 where extract(isodow from d) < 6;
