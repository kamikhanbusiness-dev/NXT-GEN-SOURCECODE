-- Content fixes from the SEO audit (24 Dec 2026). The seed (scripts/content, shared-types defaults) carries the same
-- content. Every change is an exact-match replacement, so anything the owner has already rewritten in the Hub is left
-- alone, and re-running changes nothing.
--  1. Planning-permission FAQ: adds the conditions it left out (MCS 020(a), not cooling-only, listed buildings,
--     highway-facing walls in conservation areas).
--  2. Areas menu facts: "48 hour surveys" and "£0 call-out fees" contradicted the FAQ (2–5 working days) and the £89
--     repair call-out. Now "Free surveys" and "£0 travel charge" (installs), which the FAQ already says.
--  3. Services menu "Book a service" / "Book a repair" open the contact form with the subject preselected.
--  4. SEO titles that started with the brand name (so the template skipped the "| NXTGEN Air Conditioning" suffix
--     and they read run-together).
--  5. Redirects (Hub → Website → Redirects): /home → / and /areas/nottinghamshire → /areas, and case studies no
--     longer link to the county page.

-- ---------------------------------------------------------------- 1. planning FAQ
update public.faqs
set answer = $x$Usually not, for a house in England. Air conditioning that heats as well as cools (an air-to-air heat pump) can normally be fitted under permitted development, but only if the outdoor unit meets the MCS 020(a) noise standard and the size and position limits. A system used only for cooling doesn't qualify. Listed buildings need consent, and in a conservation area the outdoor unit can't go on a wall or roof that faces a road. Flats and Wales have different rules. We check your home against these rules at the survey.$x$
where deleted_at is null
  and answer = $x$Most domestic installations fall under permitted development, provided the outdoor unit meets size and noise rules. Listed buildings and conservation areas may need consent — we'll check for you.$x$;

-- ---------------------------------------------------------------- 2–3. menus in site settings
create or replace function app.seo24_fact(f jsonb) returns jsonb language sql immutable as $fn$
  select case
    when f->>'big' = '48' and f->>'small' = 'hour surveys'
      then f || $x${"big": "Free", "small": "surveys", "text": "Fixed price in writing after the survey"}$x$::jsonb
    when f->>'big' = '£0' and f->>'small' = 'call-out fees'
      then f || $x${"small": "travel charge", "text": "Same install prices wherever you are"}$x$::jsonb
    else f end
$fn$;

create or replace function app.seo24_promo(p jsonb) returns jsonb language sql immutable as $fn$
  select case
    when p->>'cta' = 'Book a service' and p->>'href' = '/contact' then jsonb_set(p, '{href}', '"/contact?enquiry=servicing#enquiry-form"')
    when p->>'cta' = 'Book a repair' and p->>'href' = '/contact' then jsonb_set(p, '{href}', '"/contact?enquiry=repair#enquiry-form"')
    else p end
$fn$;

create or replace function app.seo24_settings(d jsonb) returns jsonb language plpgsql immutable as $fn$
begin
  if jsonb_typeof(d #> '{content,areasMenu,facts}') = 'array' then
    d := jsonb_set(d, '{content,areasMenu,facts}',
      (select coalesce(jsonb_agg(app.seo24_fact(f) order by n), '[]'::jsonb)
       from jsonb_array_elements(d #> '{content,areasMenu,facts}') with ordinality a(f, n)));
  end if;
  if jsonb_typeof(d #> '{content,servicesMenu,promos}') = 'array' then
    d := jsonb_set(d, '{content,servicesMenu,promos}',
      (select coalesce(jsonb_agg(app.seo24_promo(p) order by n), '[]'::jsonb)
       from jsonb_array_elements(d #> '{content,servicesMenu,promos}') with ordinality a(p, n)));
  end if;
  return d;
end
$fn$;

update public.site_settings set data = app.seo24_settings(data)
where id = 1 and data is distinct from app.seo24_settings(data);

-- ---------------------------------------------------------------- 4. SEO titles
update public.services set seo = jsonb_set(seo, '{title}', to_jsonb(v.new_title))
from (values
  ('installation', $x$NXTGEN Air Conditioning Installation Nottingham$x$, $x$Aircon Installation Nottingham$x$),
  ('servicing',    $x$NXTGEN Air Conditioning Servicing Nottingham$x$,    $x$Aircon Servicing Nottingham$x$),
  ('repairs',      $x$NXTGEN Air Conditioning Repairs Nottingham$x$,      $x$Aircon Repairs Nottingham$x$)
) as v(slug, old_title, new_title)
where services.slug = v.slug and services.deleted_at is null and services.seo->>'title' = v.old_title;

update public.service_areas set seo = jsonb_set(seo, '{title}', to_jsonb($x$Air Conditioning in Arnold$x$::text))
where slug = 'arnold' and deleted_at is null and seo->>'title' = $x$NXTGEN Air Conditioning Arnold & Mapperley$x$;

-- CMS pages: draft and published together, only where the published title is still the old one. Each changed
-- page gets a revision of its new published version, as a Hub publish would.
with t(slug, old_title, new_title) as (values
  ('services', $x$NXTGEN Air Conditioning Services Nottingham$x$, $x$Aircon Services Nottingham$x$),
  ('areas',    $x$NXTGEN Air Conditioning Areas in Nottinghamshire$x$, $x$Areas We Cover in Notts$x$)
), changed as (
  update public.pages p set
    published = jsonb_set(p.published, '{seo,title}', to_jsonb(t.new_title)),
    draft = case when p.draft->'seo'->>'title' = t.old_title then jsonb_set(p.draft, '{seo,title}', to_jsonb(t.new_title)) else p.draft end
  from t
  where t.slug = p.slug and p.deleted_at is null and p.published->'seo'->>'title' = t.old_title
  returning p.id, p.published
)
insert into public.page_revisions (page_id, revision_no, doc, note)
select c.id, coalesce((select max(r.revision_no) from public.page_revisions r where r.page_id = c.id), 0) + 1,
       c.published, 'SEO audit 2026-12-24: page title no longer starts with the brand name'
from changed c;

-- ---------------------------------------------------------------- 5. redirects + county page links
insert into public.redirects (from_path, to_path, status_code, note)
select v.from_path, v.to_path, 301, v.note
from (values
  ('/home', '/', 'SEO audit 24 Dec 2026: duplicate of the homepage'),
  ('/areas/nottinghamshire', '/areas', 'SEO audit 24 Dec 2026: the county page had no content of its own; /areas covers the county')
) as v(from_path, to_path, note)
where not exists (select 1 from public.redirects r where lower(r.from_path) = lower(v.from_path) and r.deleted_at is null);

-- Case studies list the towns they prove; the county region is not a town page (it now redirects).
update public.projects set area_ids = array_remove(area_ids, a.id)
from public.service_areas a
where a.kind = 'region' and a.id = any(projects.area_ids);

drop function app.seo24_settings(jsonb);
drop function app.seo24_promo(jsonb);
drop function app.seo24_fact(jsonb);
