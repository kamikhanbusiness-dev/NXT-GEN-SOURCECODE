-- ============================================================================
-- 0003 Dynamic quotation forms (working copy + immutable versions), leads,
-- quotations with priced item snapshots, activity notes.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Forms
-- ---------------------------------------------------------------------------
create table public.quotation_forms (
  id                 uuid primary key default gen_random_uuid(),
  key                text not null check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name               text not null,
  description        text not null default '',
  success_message    text not null default 'Thanks! We will be in touch shortly.',
  current_version_id uuid,          -- FK added below (circular)
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.admin_users (id),
  updated_by         uuid references public.admin_users (id),
  deleted_at         timestamptz,
  version            integer not null default 1
);
create unique index quotation_forms_key_uq on public.quotation_forms (key) where deleted_at is null;

create type public.form_field_type as enum
  ('text', 'textarea', 'email', 'phone', 'number', 'select', 'multi_select', 'radio', 'checkbox', 'date', 'file', 'postcode');

create table public.quotation_form_fields (
  id           uuid primary key default gen_random_uuid(),
  form_id      uuid not null references public.quotation_forms (id) on delete cascade,
  key          text not null check (key ~ '^[a-z][a-z0-9_]{0,62}$'),
  label        text not null check (length(label) between 1 and 200),
  type         public.form_field_type not null,
  placeholder  text not null default '',
  help_text    text not null default '',
  -- [{ "value": "wall_split", "label": "Wall split", "priceTierCode": "wall-2kw"? }]
  options      jsonb not null default '[]'::jsonb,
  -- { required, min, max, step, minLength, maxLength, pattern, patternMessage, minSelected, maxSelected,
  --   minDate, maxDate, maxFileSizeMb, accept: [mime], maxFiles }
  validation   jsonb not null default '{}'::jsonb,
  -- { "mode": "all"|"any", "rules": [{ "field": "property_type", "op": "eq"|"neq"|"in"|"gt"|"lt"|"truthy", "value": … }] }
  conditions   jsonb,
  -- Optional mapping onto first-class quotation columns
  maps_to      text check (maps_to in ('customer_name', 'email', 'phone', 'postcode', 'service_id', 'area_id', 'message')),
  width        text not null default 'full' check (width in ('full', 'half')),
  sort_order   integer not null default 0,
  is_published boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  version      integer not null default 1,
  constraint form_fields_options_array check (jsonb_typeof(options) = 'array'),
  constraint form_fields_choice_has_options check (
    type not in ('select', 'multi_select', 'radio') or jsonb_array_length(options) > 0)
);
create unique index quotation_form_fields_key_uq on public.quotation_form_fields (form_id, key);
create unique index quotation_form_fields_maps_to_uq on public.quotation_form_fields (form_id, maps_to) where maps_to is not null;
create index quotation_form_fields_order_idx on public.quotation_form_fields (form_id, sort_order);

create table public.quotation_form_versions (
  id           uuid primary key default gen_random_uuid(),
  form_id      uuid not null references public.quotation_forms (id),
  version_no   integer not null check (version_no > 0),
  schema       jsonb not null,           -- FormSchema (packages/shared-types/src/forms/schema.ts)
  checksum     text not null,            -- sha256 of schema, lets clients detect identical re-publishes
  changelog    text not null default '',
  published_at timestamptz not null default now(),
  published_by uuid references public.admin_users (id),
  unique (form_id, version_no)
);
create index quotation_form_versions_form_idx on public.quotation_form_versions (form_id, version_no desc);

alter table public.quotation_forms
  add constraint quotation_forms_current_version_fk
  foreign key (current_version_id) references public.quotation_form_versions (id);

-- Published versions are immutable: submissions depend on them.
create or replace function app.forbid_mutation() returns trigger
language plpgsql as $$
begin
  raise exception '% is immutable', tg_table_name using errcode = 'P0001', hint = 'IMMUTABLE_RECORD';
end $$;
create trigger quotation_form_versions_immutable before update or delete on public.quotation_form_versions
  for each row execute function app.forbid_mutation();

-- A field key that appeared in any published version cannot be renamed (answers are stored by key).
create or replace function app.guard_published_field_key() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.key is distinct from old.key and exists (
    select 1 from public.quotation_form_versions v
     where v.form_id = old.form_id
       and v.schema -> 'fields' @> jsonb_build_array(jsonb_build_object('key', old.key))) then
    raise exception 'Field key "%" is used by a published version and cannot be renamed', old.key
      using errcode = 'P0001', hint = 'FIELD_KEY_LOCKED';
  end if;
  return new;
end $$;
create trigger guard_published_field_key before update of key on public.quotation_form_fields
  for each row execute function app.guard_published_field_key();

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------
create type public.lead_status as enum ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'duplicate');
create type public.lead_source as enum ('quote_form', 'contact_form', 'callback', 'booking', 'review', 'phone', 'email', 'referral', 'manual', 'other');

create table public.leads (
  id                       uuid primary key default gen_random_uuid(),
  full_name                text not null check (length(full_name) between 1 and 160),
  email                    extensions.citext,
  email_normalized         text,           -- lowercase, gmail dots/plus stripped (domain DuplicateDetector)
  phone                    text,
  phone_e164               text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  postcode                 text,
  message                  text not null default '',
  source                   public.lead_source not null,
  -- { utm_source, utm_medium, utm_campaign, utm_term, utm_content, referrer, landing_path, gclid }
  attribution              jsonb not null default '{}'::jsonb,
  status                   public.lead_status not null default 'new',
  score                    smallint not null default 0 check (score between 0 and 100),
  assigned_to              uuid references public.admin_users (id),
  duplicate_of_id          uuid references public.leads (id),
  service_id               uuid references public.services (id),
  area_id                  uuid references public.service_areas (id),
  submission_count         integer not null default 1,
  last_submitted_at        timestamptz not null default now(),
  last_contacted_at        timestamptz,
  lost_reason              text,
  consent_marketing        boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid references public.admin_users (id),
  updated_by               uuid references public.admin_users (id),
  deleted_at               timestamptz,
  version                  integer not null default 1,
  constraint leads_contactable check (email is not null or phone_e164 is not null),
  constraint leads_not_self_duplicate check (duplicate_of_id is distinct from id)
);
create index leads_email_norm_idx on public.leads (email_normalized, created_at desc) where deleted_at is null;
create index leads_phone_idx on public.leads (phone_e164, created_at desc) where deleted_at is null;
create index leads_pipeline_idx on public.leads (status, created_at desc, id desc) where deleted_at is null;
create index leads_assignee_idx on public.leads (assigned_to, status) where deleted_at is null;
create index leads_name_trgm on public.leads using gin (full_name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------------
create type public.quotation_status as enum ('new', 'in_review', 'quoted', 'accepted', 'rejected', 'expired');

create sequence public.quotation_reference_seq;

create table public.quotations (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique
                     default ('Q-' || to_char(now() at time zone 'utc', 'YYYY') || '-' ||
                              lpad(nextval('public.quotation_reference_seq')::text, 6, '0')),
  form_id          uuid references public.quotation_forms (id),
  form_version_id  uuid references public.quotation_form_versions (id),
  lead_id          uuid references public.leads (id),
  service_id       uuid references public.services (id),
  area_id          uuid references public.service_areas (id),
  status           public.quotation_status not null default 'new',
  customer_name    text not null check (length(customer_name) between 1 and 160),
  email            extensions.citext,
  phone            text,
  postcode         text,
  message          text not null default '',
  answers          jsonb not null default '{}'::jsonb,       -- keyed by field key of form_version_id
  attachments      jsonb not null default '[]'::jsonb,       -- [{ fieldKey, path, name, size, mime }]
  currency         char(3) not null default 'GBP',
  subtotal_minor   bigint not null default 0 check (subtotal_minor >= 0),
  discount_minor   bigint not null default 0 check (discount_minor >= 0),
  total_minor      bigint generated always as (greatest(subtotal_minor - discount_minor, 0)) stored,
  valid_until      date,
  assigned_to      uuid references public.admin_users (id),
  attribution      jsonb not null default '{}'::jsonb,
  ip_hash          text,
  user_agent       text,
  submitted_at     timestamptz not null default now(),
  quoted_at        timestamptz,
  decided_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references public.admin_users (id),
  updated_by       uuid references public.admin_users (id),
  deleted_at       timestamptz,
  version          integer not null default 1,
  constraint quotations_contactable check (email is not null or phone is not null),
  constraint quotations_quoted_has_validity check (status not in ('quoted', 'accepted') or valid_until is not null)
);
create index quotations_list_idx on public.quotations (status, submitted_at desc, id desc) where deleted_at is null;
create index quotations_cursor_idx on public.quotations (submitted_at desc, id desc) where deleted_at is null;
create index quotations_assignee_idx on public.quotations (assigned_to, status) where deleted_at is null;
create index quotations_service_idx on public.quotations (service_id, status) where deleted_at is null;
create index quotations_lead_idx on public.quotations (lead_id);
create index quotations_expiry_idx on public.quotations (valid_until) where status in ('new', 'in_review', 'quoted') and deleted_at is null;
create index quotations_search_trgm on public.quotations
  using gin ((customer_name || ' ' || coalesce(email::text, '') || ' ' || reference) extensions.gin_trgm_ops);

create table public.quotation_items (
  id                uuid primary key default gen_random_uuid(),
  quotation_id      uuid not null references public.quotations (id) on delete cascade,
  service_id        uuid references public.services (id),
  pricing_id        uuid references public.service_pricing (id),
  description       text not null,
  quantity          numeric(10, 2) not null default 1 check (quantity > 0),
  unit              public.price_unit not null default 'fixed',
  unit_amount_minor bigint not null check (unit_amount_minor >= 0),
  discount_minor    bigint not null default 0 check (discount_minor >= 0),
  line_total_minor  bigint not null check (line_total_minor >= 0),
  -- Frozen at quote time: { tier: {...}, discount: {...}|null, calculatedAt, currency, rule }
  snapshot          jsonb not null,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  constraint quotation_items_total_consistent check (line_total_minor <= (unit_amount_minor * quantity)::bigint)
);
create index quotation_items_quotation_idx on public.quotation_items (quotation_id, sort_order);

-- ---------------------------------------------------------------------------
-- Activity notes (timeline for leads, quotations, appointments)
-- ---------------------------------------------------------------------------
create table public.activity_notes (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid references public.leads (id) on delete cascade,
  quotation_id   uuid references public.quotations (id) on delete cascade,
  appointment_id uuid,  -- FK added in 0004
  kind           text not null check (kind in ('note', 'status_change', 'assignment', 'call', 'email', 'submission', 'system')),
  body           text not null default '',
  meta           jsonb not null default '{}'::jsonb,
  author_id      uuid references public.admin_users (id),
  created_at     timestamptz not null default now(),
  constraint activity_notes_one_subject check (num_nonnulls(lead_id, quotation_id, appointment_id) = 1)
);
create index activity_notes_lead_idx on public.activity_notes (lead_id, created_at desc) where lead_id is not null;
create index activity_notes_quotation_idx on public.activity_notes (quotation_id, created_at desc) where quotation_id is not null;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['quotation_forms', 'quotation_form_fields', 'leads', 'quotations'] loop
    perform app.install_row_triggers(format('public.%I', t)::regclass);
  end loop;
end $$;

select app.install_audit('public.quotation_forms');
select app.install_audit('public.quotation_form_fields');
select app.install_audit('public.quotation_form_versions');
select app.install_audit('public.leads', 'admin_only');
select app.install_audit('public.quotations', 'admin_only');
select app.install_audit('public.quotation_items', 'admin_only');

select app.install_content_revision('public.quotation_forms');
select app.install_content_revision('public.quotation_form_versions');
