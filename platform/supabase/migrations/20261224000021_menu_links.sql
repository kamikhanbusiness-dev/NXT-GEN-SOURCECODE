-- Menu links (SEO audit, 24 Dec 2026). The seed (scripts/content/generate-content-seed.ts) carries the same menus.
--  - Header "Servicing" and "Commercial" pointed at anchors on /services; they now link to the real service pages,
--    which is where the site-wide header links do the most for those pages.
--  - Footer "Price Promise" went to the quote page and no promise is published (it is on the owner's open
--    questions); it becomes "Price guide" → /air-conditioning-cost.
-- Only items still exactly as seeded change, so anything edited in the Hub stays. Re-running changes nothing.

create or replace function app.seo24_menu_item(i jsonb) returns jsonb language sql immutable as $fn$
  select case
    when i->>'label' = 'Servicing' and i->>'href' = '/services#servicing' then jsonb_set(i, '{href}', '"/services/servicing"')
    when i->>'label' = 'Commercial' and i->>'href' = '/services#commercial' then jsonb_set(i, '{href}', '"/services/commercial"')
    when i->>'label' = 'Price Promise' and i->>'href' = '/get-a-quote' then i || '{"label": "Price guide", "href": "/air-conditioning-cost"}'::jsonb
    else i end
$fn$;

create or replace function app.seo24_menu(items jsonb) returns jsonb language sql immutable as $fn$
  select coalesce(jsonb_agg(app.seo24_menu_item(i) order by n), '[]'::jsonb)
  from jsonb_array_elements(items) with ordinality m(i, n)
$fn$;

update public.menus set items = app.seo24_menu(items)
where key in ('header', 'footer') and jsonb_typeof(items) = 'array' and items is distinct from app.seo24_menu(items);

drop function app.seo24_menu(jsonb);
drop function app.seo24_menu_item(jsonb);
