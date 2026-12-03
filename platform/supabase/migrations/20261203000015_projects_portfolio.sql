-- ============================================================================
-- 0015 Our work: a portfolio of completed jobs, managed in the admin portal.
--
--   projects       one row per job: title, story, where, what was fitted, and an ordered
--                  gallery of photos in the public-media bucket (images[0] is the cover).
--   our-work page  system page that shows the full gallery (/our-work).
--   home page      a "Recent installations" strip (featured projects) above the reviews.
--   header menu    "Our Work" link.
--   site settings  the business's real Instagram profile.
-- ============================================================================

create table public.projects (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (length(title) between 2 and 120),
  slug           text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  summary        text not null default '' check (length(summary) <= 300),
  description    text not null default '' check (length(description) <= 5000),
  -- Free text so the owner can add their own groupings (Home, Office, Restaurant ...).
  -- The website builds its filter chips from the values in use.
  category       text not null default '' check (length(category) <= 40),
  location       text not null default '' check (length(location) <= 120),
  -- What was fitted, e.g. "Daikin Stylish · 2 × 2.5 kW wall splits"
  system_details text not null default '' check (length(system_details) <= 160),
  service_id     uuid references public.services (id),
  completed_on   date,
  -- [{ url, alt, width, height, focalX, focalY }], shape checked by the API (ProjectImageDto).
  images         jsonb not null default '[]'::jsonb,
  is_featured    boolean not null default false,
  is_published   boolean not null default false,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references public.admin_users (id),
  updated_by     uuid references public.admin_users (id),
  deleted_at     timestamptz,
  version        integer not null default 1,
  constraint projects_images_array check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 30),
  -- A live project always has a cover photo.
  constraint projects_published_has_image check (not is_published or jsonb_array_length(images) > 0)
);
create unique index projects_slug_uq on public.projects (slug) where deleted_at is null;
create index projects_public_idx on public.projects (sort_order, completed_on desc nulls last)
  where is_published and deleted_at is null;

select app.install_row_triggers('public.projects');
select app.install_audit('public.projects');
select app.install_content_revision('public.projects');

alter table public.projects enable row level security;
select app.install_admin_policies('projects', 'editor');
create policy public_read on public.projects for select to anon using (is_published and deleted_at is null);
grant select on public.projects to anon;

-- ---------------------------------------------------------------------------
-- /our-work is a website route now: custom pages can't take the slug.
-- ---------------------------------------------------------------------------
alter table public.pages drop constraint pages_reserved_slugs;
alter table public.pages add constraint pages_reserved_slugs check (
  kind = 'system' or slug not in ('admin', 'api', 'blog', 'services', 'areas', 'contact', 'about', 'get-a-quote',
                                  'home', 'sitemap', 'robots', 'privacy-policy', 'our-work'));

-- System page for the gallery (only if it isn't there yet).
insert into public.pages (slug, kind, draft, published, published_at)
select 'our-work', 'system', doc, doc, now()
from (select $q${
  "title": "Our Work",
  "seo": {
    "title": "Our Work: Air Conditioning Installations in Nottingham",
    "description": "Photos of air conditioning we have installed and serviced in homes and businesses across Nottingham and Nottinghamshire.",
    "noindex": false
  },
  "blocks": [
    {
      "id": "page-hero-work",
      "type": "page_hero",
      "hidden": false,
      "title": "Our *Work*",
      "body": "<p>A look at recent air conditioning installations by our F-Gas certified engineers, in homes, offices and shops across Nottinghamshire. Tidy pipework, neat finishes and systems sized properly for the room.</p>",
      "tone": "light",
      "media": { "kind": "scene", "name": "angled" },
      "showActions": true,
      "showServiceChips": false
    },
    {
      "id": "projects-work",
      "type": "projects",
      "hidden": false,
      "title": "Recent *Projects*",
      "intro": "",
      "limit": 48,
      "featuredOnly": false,
      "showFilters": true,
      "showLink": false
    },
    {
      "id": "cta-work",
      "type": "cta",
      "hidden": false,
      "title": "Want Results Like These?",
      "text": "Get an instant price online, then book your free, no-obligation survey with our Nottingham team.",
      "ctas": [
        { "href": "/get-a-quote", "label": "Get a quote", "variant": "primary" },
        { "href": "{phoneHref}", "label": "{phone}", "variant": "dark" }
      ]
    }
  ]
}$q$::jsonb as doc) d
where not exists (select 1 from public.pages where slug = 'our-work' and deleted_at is null);

-- Home: featured projects just above the reviews (draft and published, so nothing shows as unpublished).
do $$
declare
  block jsonb := $q${
    "id": "projects-home",
    "type": "projects",
    "hidden": false,
    "title": "Recent *Installations*",
    "intro": "A few of the systems we have fitted for customers across Nottinghamshire.",
    "limit": 6,
    "featuredOnly": true,
    "showFilters": false,
    "showLink": true
  }$q$::jsonb;
  col text;
  doc jsonb;
  blocks jsonb;
  pos int;
begin
  foreach col in array array['draft', 'published'] loop
    execute format('select %I from public.pages where slug = ''home'' and deleted_at is null', col) into doc;
    if doc is null or jsonb_typeof(doc->'blocks') <> 'array' then continue; end if;
    if exists (select 1 from jsonb_array_elements(doc->'blocks') b where b->>'type' = 'projects') then continue; end if;
    select min(i) - 1 into pos
      from jsonb_array_elements(doc->'blocks') with ordinality as t(b, i) where b->>'type' = 'reviews';
    blocks := doc->'blocks';
    if pos is null then
      blocks := blocks || jsonb_build_array(block);
    else
      blocks := jsonb_insert(blocks, array[pos::text], block);
    end if;
    execute format('update public.pages set %I = jsonb_set(%I, ''{blocks}'', $1) where slug = ''home'' and deleted_at is null', col, col)
      using blocks;
  end loop;
end $$;

-- Header: "Our Work" after "Service Areas" (or at the end).
do $$
declare
  menu_items jsonb;
  pos int;
begin
  select m.items into menu_items from public.menus m where key = 'header';
  if menu_items is null or exists (select 1 from jsonb_array_elements(menu_items) e where e->>'href' = '/our-work') then return; end if;
  select min(i) into pos from jsonb_array_elements(menu_items) with ordinality as t(e, i) where e->>'href' = '/areas';
  if pos is null then
    menu_items := menu_items || '[{"href": "/our-work", "label": "Our Work"}]'::jsonb;
  else
    menu_items := jsonb_insert(menu_items, array[pos::text], '{"href": "/our-work", "label": "Our Work"}'::jsonb);
  end if;
  update public.menus set items = menu_items where key = 'header';
end $$;

-- Instagram: replace the placeholder (bare domain) or an empty value; a real profile set by the owner is kept.
update public.site_settings
   set data = jsonb_set(data, '{social,instagram}', '"https://www.instagram.com/nxtgenairconltd/"', true)
 where id = 1
   and jsonb_typeof(data->'social') = 'object'
   and coalesce(data->'social'->>'instagram', '') in ('', 'https://instagram.com/', 'https://www.instagram.com/');
