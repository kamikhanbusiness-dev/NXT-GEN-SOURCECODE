-- ============================================================================
-- 0007 CMS: site settings, menus, block-based pages with revisions, blog posts,
-- media library, redirects. Replaces landing_pages/landing_sections (never deployed).
-- Everything the public website shows is now data.
-- ============================================================================

drop table if exists public.landing_sections cascade;
drop table if exists public.landing_pages cascade;

-- ---------------------------------------------------------------------------
-- Site settings (singleton). Shape validated by siteSettingsSchema (@nxtgen/shared-types).
-- ---------------------------------------------------------------------------
create table public.site_settings (
  id          smallint primary key default 1 check (id = 1),
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.admin_users (id),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  version     integer not null default 1,
  constraint site_settings_is_object check (jsonb_typeof(data) = 'object')
);

-- ---------------------------------------------------------------------------
-- Navigation menus (header = main nav, topbar = quick links, footer)
-- ---------------------------------------------------------------------------
create table public.menus (
  key         text primary key check (key in ('header', 'topbar', 'footer')),
  items       jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.admin_users (id),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  version     integer not null default 1
);

-- ---------------------------------------------------------------------------
-- Pages: one draft document and one published document ({ title, seo, blocks[] }).
-- System pages back fixed routes (home, services …) and cannot be deleted or renamed.
-- ---------------------------------------------------------------------------
create table public.pages (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null check (slug ~ '^([a-z0-9]+(-[a-z0-9]+)*)$'),
  kind                    text not null default 'custom' check (kind in ('system', 'custom')),
  draft                   jsonb not null,
  published               jsonb,
  published_at            timestamptz,
  published_by            uuid references public.admin_users (id),
  has_unpublished_changes boolean generated always as (published is distinct from draft) stored,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid references public.admin_users (id),
  updated_by              uuid references public.admin_users (id),
  deleted_at              timestamptz,
  version                 integer not null default 1,
  constraint pages_draft_is_object check (jsonb_typeof(draft) = 'object'),
  constraint pages_system_not_deleted check (kind = 'custom' or deleted_at is null),
  -- Routes the website owns; custom pages can't shadow them.
  constraint pages_reserved_slugs check (
    kind = 'system' or slug not in ('admin', 'api', 'blog', 'services', 'areas', 'contact', 'about', 'get-a-quote', 'home', 'sitemap', 'robots', 'privacy-policy'))
);
create unique index pages_slug_uq on public.pages (slug) where deleted_at is null;

create table public.page_revisions (
  id           bigint generated always as identity primary key,
  page_id      uuid not null references public.pages (id) on delete cascade,
  revision_no  integer not null,
  doc          jsonb not null,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  unique (page_id, revision_no)
);
create trigger page_revisions_immutable before update on public.page_revisions
  for each row execute function app.forbid_mutation();
create trigger stamp_insert before insert on public.page_revisions
  for each row execute function app.stamp_insert();

-- ---------------------------------------------------------------------------
-- Blog posts
-- ---------------------------------------------------------------------------
create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text not null check (length(title) between 1 and 160),
  excerpt       text not null default '',
  body          text not null default '',
  cover_url     text,
  cover_alt     text not null default '',
  category      text not null default '',
  tags          text[] not null default '{}',
  author_name   text not null default '',
  status        text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  published_at  timestamptz,
  seo           jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.admin_users (id),
  updated_by    uuid references public.admin_users (id),
  deleted_at    timestamptz,
  version       integer not null default 1,
  constraint posts_publish_date check (status not in ('scheduled', 'published') or published_at is not null)
);
create unique index posts_slug_uq on public.posts (slug) where deleted_at is null;
create index posts_public_idx on public.posts (published_at desc) where status in ('published', 'scheduled') and deleted_at is null;

-- ---------------------------------------------------------------------------
-- Media library (files live in Storage bucket public-media)
-- ---------------------------------------------------------------------------
create table public.media (
  id          uuid primary key default gen_random_uuid(),
  path        text not null unique,
  url         text not null,
  file_name   text not null,
  mime        text not null,
  size_bytes  integer not null check (size_bytes > 0),
  width       integer,
  height      integer,
  alt         text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  updated_by  uuid references public.admin_users (id),
  deleted_at  timestamptz,
  version     integer not null default 1
);
create index media_recent_idx on public.media (created_at desc) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Redirects (old URLs → new, for SEO)
-- ---------------------------------------------------------------------------
create table public.redirects (
  id           uuid primary key default gen_random_uuid(),
  from_path    text not null check (from_path ~ '^/[^\s?#]*$' and from_path <> '/'),
  to_path      text not null check (to_path ~ '^(/[^\s]*|https?://[^\s]+)$'),
  status_code  smallint not null default 301 check (status_code in (301, 302, 307, 308)),
  is_active    boolean not null default true,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  deleted_at   timestamptz,
  version      integer not null default 1,
  constraint redirects_no_self_loop check (from_path <> to_path)
);
create unique index redirects_from_uq on public.redirects (lower(from_path)) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Extra fields used by the website
-- ---------------------------------------------------------------------------
alter table public.services add column scene text not null default 'remote'
  check (scene in ('remote', 'angled', 'outdoor', 'service', 'van', 'office'));
alter table public.service_areas add column drive_time text not null default '';
alter table public.service_areas add column highlights text[] not null default '{}';

-- ---------------------------------------------------------------------------
-- Triggers: stamps/versions, audit, content revision
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['site_settings', 'menus', 'pages', 'posts', 'media', 'redirects'] loop
    perform app.install_row_triggers(format('public.%I', t)::regclass);
    perform app.install_audit(format('public.%I', t)::regclass);
    perform app.install_content_revision(format('public.%I', t)::regclass);
  end loop;
end $$;
-- audit_row keys record_id on `id`; menus use `key`
create or replace function app.audit_row() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  actor  uuid := app.current_user_id();
  o      jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n      jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  act    text  := lower(tg_op);
  diff   text[] := '{}';
  k      text;
begin
  if actor is null and tg_nargs > 0 and tg_argv[0] = 'admin_only' then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('updated_at', 'version', 'has_unpublished_changes') and (o -> k) is distinct from (n -> k) then
        diff := diff || k;
      end if;
    end loop;
    if array_length(diff, 1) is null then return null; end if;
    if (o ->> 'deleted_at') is null and (n ->> 'deleted_at') is not null then act := 'soft_delete';
    elsif (o ->> 'deleted_at') is not null and (n ->> 'deleted_at') is null then act := 'restore';
    elsif n ? 'published_at' and (o -> 'published_at') is distinct from (n -> 'published_at') then act := 'publish';
    end if;
  end if;
  insert into public.audit_logs (actor_id, actor_email, action, table_name, record_id, old_data, new_data, changed_fields, request_id)
  values (
    actor, app.jwt_claims() ->> 'email', act, tg_table_name,
    coalesce(n ->> 'id', o ->> 'id', n ->> 'key', o ->> 'key',
             n ->> 'service_id' || ':' || (n ->> 'area_id'), o ->> 'service_id' || ':' || (o ->> 'area_id')),
    o, n, diff, app.request_id());
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- RLS + grants
-- ---------------------------------------------------------------------------
alter table public.site_settings enable row level security;
alter table public.menus enable row level security;
alter table public.pages enable row level security;
alter table public.page_revisions enable row level security;
alter table public.posts enable row level security;
alter table public.media enable row level security;
alter table public.redirects enable row level security;

-- admins (authenticated): settings/menus/redirects need admin; content needs editor
select app.install_admin_policies('site_settings', 'admin', false);
select app.install_admin_policies('menus', 'admin', false);
select app.install_admin_policies('pages', 'editor');
select app.install_admin_policies('posts', 'editor');
select app.install_admin_policies('media', 'editor');
select app.install_admin_policies('redirects', 'admin');
create policy admin_select on public.page_revisions for select to authenticated using (app.has_role('viewer'));
create policy admin_insert on public.page_revisions for insert to authenticated with check (app.has_role('editor'));
grant select, insert on public.page_revisions to authenticated;
grant usage on all sequences in schema public to authenticated;

-- public site (anon): only what is live; never drafts (column grants)
create policy public_read on public.site_settings for select to anon using (true);
create policy public_read on public.menus for select to anon using (true);
create policy public_read on public.pages for select to anon using (published is not null and deleted_at is null);
create policy public_read on public.posts for select to anon
  using (status in ('published', 'scheduled') and published_at <= now() and deleted_at is null);
create policy public_read on public.redirects for select to anon using (is_active and deleted_at is null);
grant select on public.site_settings, public.menus, public.redirects to anon;
grant select (id, slug, kind, published, published_at, updated_at, deleted_at) on public.pages to anon;
grant select (id, slug, title, excerpt, body, cover_url, cover_alt, category, tags, author_name, status, published_at, seo, updated_at, deleted_at)
  on public.posts to anon;

-- API role: draft preview (signed preview tokens) reads drafts
create policy api_select on public.pages for select to nxtgen_api using (true);
create policy api_select on public.posts for select to nxtgen_api using (true);
create policy api_select on public.site_settings for select to nxtgen_api using (true);
create policy api_select on public.menus for select to nxtgen_api using (true);
grant select on public.pages, public.posts, public.site_settings, public.menus to nxtgen_api;
