-- ============================================================================
-- 0002 Content: landing pages/sections, services, pricing, discounts, areas,
-- coverage matrix, testimonials, FAQs, statistics, reviews.
-- Money is stored as integer minor units (pence). Every table: timestamps,
-- created_by/updated_by, soft delete where referenced, version for optimistic locking.
-- ============================================================================

create type public.publish_status as enum ('draft', 'published', 'archived');
create type public.service_status as enum ('draft', 'active', 'inactive');

-- ---------------------------------------------------------------------------
-- Landing pages + sections (draft / published documents)
-- ---------------------------------------------------------------------------
create table public.landing_pages (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$|^home$'),
  title           text not null,
  -- SEO metadata: { title, description, canonical, ogImage, noindex, jsonLd }
  seo_draft       jsonb not null default '{}'::jsonb,
  seo_published   jsonb,
  status          public.publish_status not null default 'draft',
  published_at    timestamptz,
  published_by    uuid references public.admin_users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.admin_users (id),
  updated_by      uuid references public.admin_users (id),
  deleted_at      timestamptz,
  version         integer not null default 1
);
create unique index landing_pages_slug_uq on public.landing_pages (slug) where deleted_at is null;

create table public.landing_sections (
  id              uuid primary key default gen_random_uuid(),
  page_id         uuid not null references public.landing_pages (id),
  key             text not null check (key ~ '^[a-z0-9_-]+$'),
  section_type    text not null check (section_type in
                    ('hero', 'banner', 'features', 'services', 'cta', 'statistics', 'testimonials',
                     'reviews', 'faq', 'areas', 'brands', 'gallery', 'rich_text', 'custom')),
  -- Document shape is validated by the API per section_type (title, subtitle, body, ctas[], media, items[] …)
  draft           jsonb not null default '{}'::jsonb,
  published       jsonb,
  sort_order      integer not null default 0,
  is_visible      boolean not null default true,
  has_unpublished_changes boolean generated always as (published is distinct from draft) stored,
  published_at    timestamptz,
  published_by    uuid references public.admin_users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.admin_users (id),
  updated_by      uuid references public.admin_users (id),
  deleted_at      timestamptz,
  version         integer not null default 1
);
create unique index landing_sections_key_uq on public.landing_sections (page_id, key) where deleted_at is null;
create index landing_sections_order_idx on public.landing_sections (page_id, sort_order) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Services
-- ---------------------------------------------------------------------------
create table public.service_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 80),
  slug        text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  updated_by  uuid references public.admin_users (id),
  deleted_at  timestamptz,
  version     integer not null default 1
);
create unique index service_categories_slug_uq on public.service_categories (slug) where deleted_at is null;

create table public.services (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid references public.service_categories (id),
  slug          text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name          text not null check (length(name) between 2 and 120),
  summary       text not null default '' check (length(summary) <= 300),
  description   text not null default '' check (length(description) <= 20000),
  icon          text,                                   -- lucide icon name
  media         jsonb not null default '[]'::jsonb,     -- [{ url, alt, kind: image|video }]
  benefits      text[] not null default '{}',
  seo           jsonb not null default '{}'::jsonb,
  is_featured   boolean not null default false,
  status        public.service_status not null default 'draft',
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.admin_users (id),
  updated_by    uuid references public.admin_users (id),
  deleted_at    timestamptz,
  version       integer not null default 1,
  constraint services_media_is_array check (jsonb_typeof(media) = 'array')
);
create unique index services_slug_uq on public.services (slug) where deleted_at is null;
create index services_list_idx on public.services (status, sort_order) where deleted_at is null;
create index services_category_idx on public.services (category_id) where deleted_at is null;
create index services_name_trgm on public.services using gin (name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Pricing tiers. Period overlap for the same (service, tier_code) is impossible.
-- ---------------------------------------------------------------------------
create type public.price_unit as enum ('fixed', 'from', 'per_unit', 'per_hour', 'per_day', 'per_kw', 'per_room');

create table public.service_pricing (
  id               uuid primary key default gen_random_uuid(),
  service_id       uuid not null references public.services (id),
  tier_code        text not null check (tier_code ~ '^[a-z0-9_-]+$'),
  name             text not null check (length(name) between 1 and 80),
  description      text not null default '',
  currency         char(3) not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  unit             public.price_unit not null default 'fixed',
  amount_minor     bigint not null check (amount_minor >= 0),
  max_amount_minor bigint check (max_amount_minor is null or max_amount_minor >= amount_minor),
  min_quantity     numeric(10, 2) not null default 1 check (min_quantity > 0),
  features         text[] not null default '{}',
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  sort_order       integer not null default 0,
  effective_from   timestamptz not null default now(),
  effective_to     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references public.admin_users (id),
  updated_by       uuid references public.admin_users (id),
  deleted_at       timestamptz,
  version          integer not null default 1,
  constraint service_pricing_period_valid check (effective_to is null or effective_to > effective_from),
  constraint service_pricing_no_overlap exclude using gist (
    service_id with =,
    tier_code with =,
    tstzrange(effective_from, effective_to, '[)') with &&
  ) where (deleted_at is null and is_active)
);
create index service_pricing_lookup_idx on public.service_pricing (service_id, effective_from desc) where deleted_at is null;
-- At most one default tier per service at a time (among currently open-ended rows).
create unique index service_pricing_one_default on public.service_pricing (service_id)
  where is_default and deleted_at is null and is_active and effective_to is null;

create table public.service_price_history (
  id               bigint generated always as identity primary key,
  pricing_id       uuid not null references public.service_pricing (id),
  service_id       uuid not null references public.services (id),
  changed_at       timestamptz not null default now(),
  changed_by       uuid,
  old_amount_minor bigint,
  new_amount_minor bigint,
  old_max_minor    bigint,
  new_max_minor    bigint,
  old_currency     char(3),
  new_currency     char(3),
  effective_from   timestamptz,
  effective_to     timestamptz
);
create index service_price_history_idx on public.service_price_history (pricing_id, changed_at desc);

create or replace function app.record_price_history() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT'
     or new.amount_minor is distinct from old.amount_minor
     or new.max_amount_minor is distinct from old.max_amount_minor
     or new.currency is distinct from old.currency
     or new.effective_from is distinct from old.effective_from
     or new.effective_to is distinct from old.effective_to then
    insert into public.service_price_history
      (pricing_id, service_id, changed_by, old_amount_minor, new_amount_minor, old_max_minor, new_max_minor,
       old_currency, new_currency, effective_from, effective_to)
    values
      (new.id, new.service_id, app.current_user_id(),
       case when tg_op = 'UPDATE' then old.amount_minor end, new.amount_minor,
       case when tg_op = 'UPDATE' then old.max_amount_minor end, new.max_amount_minor,
       case when tg_op = 'UPDATE' then old.currency end, new.currency,
       new.effective_from, new.effective_to);
  end if;
  return null;
end $$;
create trigger record_price_history after insert or update on public.service_pricing
  for each row execute function app.record_price_history();

-- ---------------------------------------------------------------------------
-- Discounts (scope: one tier, one service, or all services when both null)
-- ---------------------------------------------------------------------------
create table public.service_discounts (
  id           uuid primary key default gen_random_uuid(),
  service_id   uuid references public.services (id),
  pricing_id   uuid references public.service_pricing (id),
  name         text not null,
  code         text check (code is null or code ~ '^[A-Z0-9_-]{3,32}$'),  -- null = automatic
  kind         text not null check (kind in ('percent', 'fixed')),
  value        numeric(12, 2) not null,
  valid_from   timestamptz not null,
  valid_to     timestamptz,
  priority     smallint not null default 0,
  stackable    boolean not null default false,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  deleted_at   timestamptz,
  version      integer not null default 1,
  constraint discount_value_valid check (
    (kind = 'percent' and value > 0 and value <= 100) or (kind = 'fixed' and value > 0)),
  constraint discount_period_valid check (valid_to is null or valid_to > valid_from)
);
create index service_discounts_scope_idx on public.service_discounts (service_id, pricing_id, valid_from) where deleted_at is null and is_active;
create unique index service_discounts_code_uq on public.service_discounts (code) where code is not null and deleted_at is null;

-- ---------------------------------------------------------------------------
-- Service areas (region > city > zone/postcode district) + coverage matrix
-- ---------------------------------------------------------------------------
create type public.area_kind as enum ('region', 'city', 'zone', 'postcode_district');

create table public.service_areas (
  id                uuid primary key default gen_random_uuid(),
  parent_id         uuid references public.service_areas (id),
  kind              public.area_kind not null,
  name              text not null check (length(name) between 1 and 120),
  slug              text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  postcode_prefixes text[] not null default '{}',   -- e.g. {NG1,NG2,DE7}
  intro             text not null default '',       -- unique copy for local SEO page
  seo               jsonb not null default '{}'::jsonb,
  is_active         boolean not null default true,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references public.admin_users (id),
  updated_by        uuid references public.admin_users (id),
  deleted_at        timestamptz,
  version           integer not null default 1,
  constraint service_areas_not_own_parent check (parent_id is distinct from id)
);
create unique index service_areas_slug_uq on public.service_areas (slug) where deleted_at is null;
create index service_areas_parent_idx on public.service_areas (parent_id) where deleted_at is null;
create index service_areas_postcodes_idx on public.service_areas using gin (postcode_prefixes);

create table public.service_area_coverage (
  service_id      uuid not null references public.services (id),
  area_id         uuid not null references public.service_areas (id),
  is_enabled      boolean not null default true,
  lead_time_days  smallint not null default 0 check (lead_time_days between 0 and 365),
  surcharge_minor bigint not null default 0 check (surcharge_minor >= 0),
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.admin_users (id),
  updated_by      uuid references public.admin_users (id),
  version         integer not null default 1,
  primary key (service_id, area_id)
);
create index service_area_coverage_area_idx on public.service_area_coverage (area_id) where is_enabled;

-- ---------------------------------------------------------------------------
-- Testimonials (curated) and reviews (customer-submitted, moderated)
-- ---------------------------------------------------------------------------
create table public.testimonials (
  id           uuid primary key default gen_random_uuid(),
  author_name  text not null check (length(author_name) between 1 and 120),
  author_title text not null default '',
  company      text not null default '',
  location     text not null default '',
  avatar_url   text,
  quote        text not null check (length(quote) between 5 and 2000),
  rating       smallint check (rating between 1 and 5),
  service_id   uuid references public.services (id),
  is_featured  boolean not null default false,
  is_published boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  deleted_at   timestamptz,
  version      integer not null default 1
);
create index testimonials_public_idx on public.testimonials (is_featured desc, sort_order) where is_published and deleted_at is null;

create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.review_source as enum ('website', 'google', 'facebook', 'checkatrade', 'trustpilot', 'other');

create table public.reviews (
  id               uuid primary key default gen_random_uuid(),
  service_id       uuid references public.services (id),
  author_name      text not null check (length(author_name) between 1 and 120),
  author_email     extensions.citext,
  author_location  text not null default '',
  rating           smallint not null check (rating between 1 and 5),
  title            text not null default '' check (length(title) <= 160),
  body             text not null check (length(body) between 1 and 5000),
  source           public.review_source not null default 'website',
  external_url     text,
  status           public.review_status not null default 'pending',
  is_spam          boolean not null default false,
  spam_score       numeric(4, 3) not null default 0 check (spam_score between 0 and 1),
  spam_reasons     text[] not null default '{}',
  moderated_by     uuid references public.admin_users (id),
  moderated_at     timestamptz,
  rejection_reason text,
  ip_hash          text,
  submitted_at     timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references public.admin_users (id),
  updated_by       uuid references public.admin_users (id),
  deleted_at       timestamptz,
  version          integer not null default 1
);
create index reviews_queue_idx on public.reviews (status, is_spam, submitted_at desc) where deleted_at is null;
create index reviews_public_idx on public.reviews (service_id, submitted_at desc) where status = 'approved' and not is_spam and deleted_at is null;
create index reviews_ip_idx on public.reviews (ip_hash, submitted_at desc);

-- Aggregation used by the public site and computed statistics.
create view public.review_stats with (security_invoker = true) as
select
  count(*)::int                                   as review_count,
  round(avg(rating)::numeric, 2)                  as average_rating,
  count(*) filter (where rating = 5)::int         as five_star,
  count(*) filter (where rating = 4)::int         as four_star,
  count(*) filter (where rating = 3)::int         as three_star,
  count(*) filter (where rating = 2)::int         as two_star,
  count(*) filter (where rating = 1)::int         as one_star
from public.reviews
where status = 'approved' and not is_spam and deleted_at is null;

-- ---------------------------------------------------------------------------
-- FAQs
-- ---------------------------------------------------------------------------
create table public.faq_categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 1 and 80),
  slug         text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  deleted_at   timestamptz,
  version      integer not null default 1
);
create unique index faq_categories_slug_uq on public.faq_categories (slug) where deleted_at is null;

create table public.faqs (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid references public.faq_categories (id),
  service_id  uuid references public.services (id),
  question    text not null check (length(question) between 5 and 300),
  answer      text not null check (length(answer) between 1 and 5000),
  status      public.publish_status not null default 'draft',
  sort_order  integer not null default 0,
  search      tsvector generated always as (
                setweight(to_tsvector('english', coalesce(question, '')), 'A') ||
                setweight(to_tsvector('english', coalesce(answer, '')), 'B')) stored,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  updated_by  uuid references public.admin_users (id),
  deleted_at  timestamptz,
  version     integer not null default 1
);
create index faqs_public_idx on public.faqs (category_id, sort_order) where status = 'published' and deleted_at is null;
create index faqs_search_idx on public.faqs using gin (search);

-- ---------------------------------------------------------------------------
-- Statistics (landing page counters)
-- ---------------------------------------------------------------------------
create table public.statistics (
  id          uuid primary key default gen_random_uuid(),
  key         text not null check (key ~ '^[a-z0-9_]+$'),
  label       text not null check (length(label) between 1 and 80),
  value       numeric(14, 2),
  prefix      text not null default '' check (length(prefix) <= 8),
  suffix      text not null default '' check (length(suffix) <= 8),
  decimals    smallint not null default 0 check (decimals between 0 and 2),
  source      text not null default 'manual' check (source in ('manual', 'computed')),
  metric      text check (metric ~ '^(approved_reviews_count|average_rating|completed_appointments|accepted_quotations|years_since:[0-9]{4})$'),
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  updated_by  uuid references public.admin_users (id),
  deleted_at  timestamptz,
  version     integer not null default 1,
  constraint statistics_source_consistent check (
    (source = 'manual' and value is not null) or (source = 'computed' and metric is not null))
);
create unique index statistics_key_uq on public.statistics (key) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Triggers: row stamps/versions, audit, content revision
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'landing_pages', 'landing_sections', 'service_categories', 'services', 'service_pricing',
    'service_discounts', 'service_areas', 'service_area_coverage', 'testimonials', 'reviews',
    'faq_categories', 'faqs', 'statistics']
  loop
    perform app.install_row_triggers(format('public.%I', t)::regclass);
    perform app.install_audit(format('public.%I', t)::regclass, case when t = 'reviews' then 'admin_only' else 'all' end);
    perform app.install_content_revision(format('public.%I', t)::regclass);
  end loop;
end $$;
