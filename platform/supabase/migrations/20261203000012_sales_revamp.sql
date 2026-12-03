-- ============================================================================
-- 0012 Sales revamp (docs/SALES-REVAMP-SPEC.md).
--
--   Quotations   website form submissions → New → Scheduled (visit) | Rejected | Expired
--   Leads        contact form / call-backs → New → Contacted → Visit scheduled | Not interested
--   Visits       one shared record, created from a quotation or a lead, assigned to a Worker or Owner,
--                Scheduled → Done (with remarks)
--
-- Removes customer self-booking (availability slots, appointments) and the old
-- lead → quotation → booking pipeline, and clears all sales data from the app. Nothing is destroyed:
-- the old tables (leads, quotations, quotation items, activity, appointments, slots) and the matching
-- outbox events, notifications and audit rows move to the private `sales_archive` schema, readable only
-- by the database owner. Drop it once nobody needs the history:  drop schema sales_archive cascade;
-- Form designer forms are kept.
-- Customer uploads in the quotation-uploads bucket are removed separately with
-- `pnpm --filter @nxtgen/backend sales:wipe-uploads` (Supabase forbids deleting storage rows in SQL).
--
-- Roles: adds `worker` (rank 5, below viewer) who sees only the visits assigned to them.
-- The Sales "Owner" is any role ≥ admin.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Move Booking, the old pipeline and every sales row out of the app (into sales_archive)
-- ---------------------------------------------------------------------------
create schema sales_archive;
revoke all on schema sales_archive from public, anon, authenticated, nxtgen_api;
comment on schema sales_archive is
  'Sales data from before the revamp (migration 20261203000012). Owner-only. Drop when no longer needed.';

-- Their triggers keep the old pipeline in step; the archive is frozen, so remove them first.
drop trigger quotations_sync_lead on public.quotations;
drop trigger appointments_sync_lead on public.appointments;
drop trigger leads_guard_status on public.leads;
drop trigger quotations_guard_pipeline on public.quotations;
drop trigger appointments_guard_quotation on public.appointments;
drop function app.sync_lead_pipeline_trigger();
drop function app.sync_lead_pipeline(uuid);
drop function app.guard_lead_status();
drop function app.guard_quotation_pipeline();
drop function app.guard_appointment_quotation();
drop function app.claim_slot(uuid);
drop function app.release_slot(uuid);

-- Rows in shared tables that belong to the old sales records: copy to the archive, then remove.
create table sales_archive.outbox_events as
  select * from public.outbox_events
   where aggregate_type in ('lead', 'quotation', 'appointment')
      or topic like 'lead.%' or topic like 'quotation.%' or topic like 'appointment.%' or topic = 'estimate.emailed';
create table sales_archive.admin_notifications as
  select * from public.admin_notifications
   where kind in ('callback', 'quote_request', 'enquiry', 'lead', 'quotation', 'booking', 'booking_moved', 'booking_cancelled');
create table sales_archive.audit_logs as
  select * from public.audit_logs
   where table_name in ('leads', 'quotations', 'quotation_items', 'activity_notes', 'appointments', 'availability_slots');
delete from public.admin_notifications where id in (select id from sales_archive.admin_notifications);
delete from public.outbox_events where id in (select id from sales_archive.outbox_events);
delete from public.audit_logs where id in (select id from sales_archive.audit_logs);

-- The tables themselves (with their rows, keys, enums and sequences) move as they are.
do $$
declare t text;
begin
  foreach t in array array['activity_notes', 'quotation_items', 'appointments', 'availability_slots', 'quotations', 'leads'] loop
    execute format('alter table public.%I set schema sales_archive', t);
    -- No more audit or row-stamp triggers on frozen history.
    execute format('drop trigger if exists audit_row on sales_archive.%I', t);
    execute format('drop trigger if exists touch_row on sales_archive.%I', t);
    execute format('drop trigger if exists stamp_insert on sales_archive.%I', t);
    execute format('revoke all on sales_archive.%I from public, anon, authenticated, nxtgen_api', t);
  end loop;
end $$;
alter sequence public.appointment_reference_seq set schema sales_archive;
alter sequence public.quotation_reference_seq set schema sales_archive;
alter type public.appointment_status set schema sales_archive;
alter type public.quotation_status set schema sales_archive;
alter type public.lead_status set schema sales_archive;
alter type public.lead_source set schema sales_archive;
revoke all on all tables in schema sales_archive from public, anon, authenticated, nxtgen_api;

-- Statistics that counted bookings / accepted quotations now count completed visits.
alter table public.statistics drop constraint statistics_metric_check;
update public.statistics set metric = 'completed_visits'
 where metric in ('completed_appointments', 'accepted_quotations');
alter table public.statistics add constraint statistics_metric_check
  check (metric ~ '^(approved_reviews_count|average_rating|completed_visits|years_since:[0-9]{4})$');

-- Form fields: quotations no longer have an area; they gain an address line.
update public.quotation_form_fields set maps_to = null where maps_to = 'area_id';
alter table public.quotation_form_fields drop constraint quotation_form_fields_maps_to_check;
alter table public.quotation_form_fields add constraint quotation_form_fields_maps_to_check
  check (maps_to in ('customer_name', 'email', 'phone', 'postcode', 'address_line', 'service_id', 'message'));

-- ---------------------------------------------------------------------------
-- 2. Roles
-- ---------------------------------------------------------------------------
insert into public.roles (key, name, rank, description) values
  ('worker', 'Worker', 5, 'Sees and completes only the site visits assigned to them');
update public.roles set description = 'Everything an editor can do, plus Sales (quotations, leads, visits), pricing and forms'
 where key = 'admin';

-- ---------------------------------------------------------------------------
-- 3. Schema
-- ---------------------------------------------------------------------------
create type public.quotation_status as enum ('new', 'scheduled', 'rejected', 'expired');
create type public.lead_status as enum ('new', 'contacted', 'visit_scheduled', 'not_interested');
create type public.lead_source as enum ('contact_form', 'callback', 'manual');
create type public.visit_status as enum ('scheduled', 'done');
create type public.visit_source as enum ('quotation', 'lead');
create type public.sales_activity_kind as enum ('note', 'call', 'email', 'status_change', 'assignment', 'system');

create sequence public.quotation_reference_seq;
create sequence public.lead_reference_seq;
create sequence public.visit_reference_seq;

create function app.reference(prefix text, seq regclass) returns text
language sql volatile as $$
  select prefix || '-' || to_char(now() at time zone 'Europe/London', 'YYYY') || '-' || lpad(nextval(seq)::text, 6, '0')
$$;

-- Today in the business time zone (visit due dates are London calendar dates).
create function app.business_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/London')::date $$;

-- ---------------------------------------------------------------- quotations
create table public.quotations (
  id                uuid primary key default gen_random_uuid(),
  reference         text not null unique default app.reference('Q', 'public.quotation_reference_seq'),
  form_id           uuid not null references public.quotation_forms (id),
  form_version_id   uuid not null references public.quotation_form_versions (id),
  status            public.quotation_status not null default 'new',
  customer_name     text not null check (length(customer_name) between 1 and 160),
  email             extensions.citext,
  phone             text,
  phone_e164        text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  address_line      text not null default '' check (length(address_line) <= 300),
  postcode          text,
  service_id        uuid references public.services (id),
  message           text not null default '',
  answers           jsonb not null default '{}'::jsonb,
  attachments       jsonb not null default '[]'::jsonb,
  attribution       jsonb not null default '{}'::jsonb,
  ip_hash           text,
  user_agent        text,
  submitted_at      timestamptz not null default now(),
  decided_at        timestamptz,
  decided_by        uuid references public.admin_users (id),
  rejection_remarks text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references public.admin_users (id),
  updated_by        uuid references public.admin_users (id),
  deleted_at        timestamptz,
  version           integer not null default 1,
  constraint quotations_contactable check (email is not null or phone_e164 is not null),
  constraint quotations_rejected_has_remarks check (status <> 'rejected' or length(btrim(coalesce(rejection_remarks, ''))) > 0),
  constraint quotations_decided_consistent check ((status = 'new') = (decided_at is null))
);
create index quotations_list_idx on public.quotations (status, submitted_at desc, id desc) where deleted_at is null;
create index quotations_cursor_idx on public.quotations (submitted_at desc, id desc) where deleted_at is null;
create index quotations_email_idx on public.quotations (email) where deleted_at is null;
create index quotations_phone_idx on public.quotations (phone_e164) where deleted_at is null;
create index quotations_service_idx on public.quotations (service_id, status) where deleted_at is null;
create index quotations_search_trgm on public.quotations using gin (
  (customer_name || ' ' || coalesce(email::text, '') || ' ' || reference || ' ' || coalesce(postcode, '')) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------- leads
create table public.leads (
  id                    uuid primary key default gen_random_uuid(),
  reference             text not null unique default app.reference('L', 'public.lead_reference_seq'),
  full_name             text not null check (length(full_name) between 1 and 160),
  email                 extensions.citext,
  email_normalized      text,
  phone                 text,
  phone_e164            text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  postcode              text,
  message               text not null default '',
  service_id            uuid references public.services (id),
  service_label         text not null default '' check (length(service_label) <= 120),
  source                public.lead_source not null,
  status                public.lead_status not null default 'new',
  not_interested_reason text,
  attribution           jsonb not null default '{}'::jsonb,
  consent_marketing     boolean not null default false,
  submission_count      integer not null default 1,
  last_submitted_at     timestamptz not null default now(),
  last_contacted_at     timestamptz,
  closed_at             timestamptz,
  closed_by             uuid references public.admin_users (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references public.admin_users (id),
  updated_by            uuid references public.admin_users (id),
  deleted_at            timestamptz,
  version               integer not null default 1,
  constraint leads_contactable check (email is not null or phone_e164 is not null),
  constraint leads_closed_consistent check ((status in ('new', 'contacted')) = (closed_at is null))
);
create index leads_list_idx on public.leads (status, last_submitted_at desc, id desc) where deleted_at is null;
create index leads_email_norm_idx on public.leads (email_normalized, created_at desc) where deleted_at is null;
create index leads_phone_idx on public.leads (phone_e164, created_at desc) where deleted_at is null;
create index leads_service_idx on public.leads (service_id) where deleted_at is null;
create index leads_search_trgm on public.leads using gin (
  (full_name || ' ' || coalesce(email::text, '') || ' ' || coalesce(phone, '') || ' ' || reference) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------- scheduled visits
create table public.scheduled_visits (
  id                 uuid primary key default gen_random_uuid(),
  reference          text not null unique default app.reference('V', 'public.visit_reference_seq'),
  source_type        public.visit_source not null,
  quotation_id       uuid references public.quotations (id) on delete restrict,
  lead_id            uuid references public.leads (id) on delete restrict,
  due_date           date not null,
  due_time           time,
  assigned_to        uuid not null references public.admin_users (id),
  status             public.visit_status not null default 'scheduled',
  brief              text not null default '' check (length(brief) <= 4000),
  -- Copied from the source when scheduled, so the assignee never needs to read quotations or leads.
  customer_name      text not null check (length(customer_name) between 1 and 160),
  phone              text,
  email              extensions.citext,
  address_line       text not null default '' check (length(address_line) <= 300),
  postcode           text,
  service_id         uuid references public.services (id),
  service_label      text not null default '' check (length(service_label) <= 120),
  completion_remarks text,
  completed_at       timestamptz,
  completed_by       uuid references public.admin_users (id),
  scheduled_by       uuid references public.admin_users (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.admin_users (id),
  updated_by         uuid references public.admin_users (id),
  version            integer not null default 1,
  constraint visits_one_source check (
    (source_type = 'quotation' and quotation_id is not null and lead_id is null)
    or (source_type = 'lead' and lead_id is not null and quotation_id is null)),
  constraint visits_done_consistent check (
    (status = 'done') = (completed_at is not null and completed_by is not null
                         and length(btrim(coalesce(completion_remarks, ''))) > 0))
);
-- One visit per quotation / lead (spec A6).
create unique index visits_quotation_uq on public.scheduled_visits (quotation_id) where quotation_id is not null;
create unique index visits_lead_uq on public.scheduled_visits (lead_id) where lead_id is not null;
create index visits_assignee_idx on public.scheduled_visits (assigned_to, status, due_date);
create index visits_due_idx on public.scheduled_visits (status, due_date, due_time);
create index visits_service_idx on public.scheduled_visits (service_id, status);

-- ---------------------------------------------------------------- activity (append-only)
create table public.sales_activity (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid references public.quotations (id) on delete cascade,
  lead_id      uuid references public.leads (id) on delete cascade,
  visit_id     uuid references public.scheduled_visits (id) on delete cascade,
  kind         public.sales_activity_kind not null,
  body         text not null default '' check (length(body) <= 5000),
  meta         jsonb not null default '{}'::jsonb,
  author_id    uuid references public.admin_users (id),
  created_at   timestamptz not null default now(),
  constraint sales_activity_one_subject check (num_nonnulls(quotation_id, lead_id, visit_id) = 1)
);
create index sales_activity_quotation_idx on public.sales_activity (quotation_id, created_at desc) where quotation_id is not null;
create index sales_activity_lead_idx on public.sales_activity (lead_id, created_at desc) where lead_id is not null;
create index sales_activity_visit_idx on public.sales_activity (visit_id, created_at desc) where visit_id is not null;
create trigger sales_activity_immutable before update or delete on public.sales_activity
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------------------
-- 4. Rules (the database is the source of truth; see spec §2.8)
-- ---------------------------------------------------------------------------
create function app.sales_rule(msg text) returns void
language plpgsql as $$
begin
  raise exception '%', msg using errcode = 'P0001', hint = 'INVALID_TRANSITION';
end $$;

create function app.admin_name(p_id uuid) returns text
language sql stable security definer
set search_path = pg_catalog, public
as $$ select coalesce((select full_name from public.admin_users where id = p_id), 'the team') $$;

create function app.visit_when(d date, t time) returns text
language sql immutable as $$
  select trim(to_char(d, 'Dy FMDD Mon YYYY') || coalesce(' at ' || to_char(t, 'HH24:MI'), ''))
$$;

-- Who is doing this, for activity rows: the signed-in user, or null for the system.
create function app.sales_actor() returns uuid
language sql stable as $$ select app.current_user_id() $$;

-- ---------------------------------------------------------------- quotations
create function app.guard_quotation() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'new' then
      perform app.sales_rule(format('Quotation %s is already %s', old.reference, old.status));
    end if;
    if new.status = 'scheduled'
       and not exists (select 1 from public.scheduled_visits v where v.quotation_id = new.id) then
      perform app.sales_rule('Schedule a visit to move a quotation to Scheduled');
    end if;
    new.decided_at := now();
    new.decided_by := coalesce(app.sales_actor(), new.decided_by);
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    if old.status <> 'new' or exists (select 1 from public.scheduled_visits v where v.quotation_id = old.id) then
      perform app.sales_rule('Only a New quotation without a visit can be deleted');
    end if;
  end if;
  return new;
end $$;
create trigger quotations_guard before update on public.quotations
  for each row execute function app.guard_quotation();

create function app.log_quotation_status() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v record;
  body text;
begin
  if new.status = old.status then return null; end if;
  if new.status = 'scheduled' then
    select reference, due_date, due_time, assigned_to into v from public.scheduled_visits where quotation_id = new.id;
    body := format('Visit %s scheduled for %s with %s', v.reference, app.visit_when(v.due_date, v.due_time), app.admin_name(v.assigned_to));
  elsif new.status = 'rejected' then
    body := 'Rejected: ' || new.rejection_remarks;
  else
    body := 'Expired';
  end if;
  insert into public.sales_activity (quotation_id, kind, body, meta, author_id)
  values (new.id, 'status_change', body, jsonb_build_object('from', old.status, 'to', new.status), app.sales_actor());
  return null;
end $$;
create trigger quotations_log_status after update of status on public.quotations
  for each row execute function app.log_quotation_status();

-- ---------------------------------------------------------------- leads
create function app.guard_lead() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'new' and new.status in ('contacted', 'visit_scheduled', 'not_interested'))
      or (old.status = 'contacted' and new.status in ('visit_scheduled', 'not_interested'))) then
      perform app.sales_rule(format('A lead can''t move from %s to %s', old.status, new.status));
    end if;
    if new.status = 'visit_scheduled'
       and not exists (select 1 from public.scheduled_visits v where v.lead_id = new.id) then
      perform app.sales_rule('Schedule a visit to move a lead to Visit scheduled');
    end if;
    if new.status = 'contacted' then
      new.last_contacted_at := coalesce(new.last_contacted_at, now());
    end if;
    if new.status in ('visit_scheduled', 'not_interested') then
      new.closed_at := now();
      new.closed_by := coalesce(app.sales_actor(), new.closed_by);
    end if;
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    if old.status <> 'new' or exists (select 1 from public.scheduled_visits v where v.lead_id = old.id) then
      perform app.sales_rule('Only a New lead without a visit can be deleted');
    end if;
  end if;
  return new;
end $$;
create trigger leads_guard before update on public.leads
  for each row execute function app.guard_lead();

create function app.log_lead_status() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  v record;
  body text;
begin
  if new.status = old.status then return null; end if;
  if new.status = 'visit_scheduled' then
    select reference, due_date, due_time, assigned_to into v from public.scheduled_visits where lead_id = new.id;
    body := format('Visit %s scheduled for %s with %s', v.reference, app.visit_when(v.due_date, v.due_time), app.admin_name(v.assigned_to));
  elsif new.status = 'not_interested' then
    body := 'Marked not interested' || coalesce(': ' || nullif(btrim(new.not_interested_reason), ''), '');
  else
    body := 'Marked contacted';
  end if;
  insert into public.sales_activity (lead_id, kind, body, meta, author_id)
  values (new.id, 'status_change', body, jsonb_build_object('from', old.status, 'to', new.status), app.sales_actor());
  return null;
end $$;
create trigger leads_log_status after update of status on public.leads
  for each row execute function app.log_lead_status();

-- ---------------------------------------------------------------- visits
create function app.check_visit_assignee(p_user uuid) returns void
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (select 1 from public.admin_users
                  where id = p_user and is_active and deleted_at is null
                    and role_key in ('worker', 'admin', 'super_admin')) then
    perform app.sales_rule('Visits can only be assigned to an active Worker or Owner');
  end if;
end $$;

create function app.guard_visit_insert() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  src_status text;
begin
  if new.status <> 'scheduled' then
    perform app.sales_rule('A new visit starts as Scheduled');
  end if;
  if new.due_date < app.business_today() then
    perform app.sales_rule('The visit date can''t be in the past');
  end if;
  perform app.check_visit_assignee(new.assigned_to);
  if new.source_type = 'quotation' then
    select status::text into src_status from public.quotations where id = new.quotation_id and deleted_at is null;
    if src_status is distinct from 'new' then
      perform app.sales_rule('A visit can only be scheduled from a New quotation');
    end if;
  else
    select status::text into src_status from public.leads where id = new.lead_id and deleted_at is null;
    if src_status is null or src_status not in ('new', 'contacted') then
      perform app.sales_rule('A visit can only be scheduled from a New or Contacted lead');
    end if;
  end if;
  new.scheduled_by := coalesce(app.sales_actor(), new.scheduled_by);
  return new;
end $$;
create trigger visits_guard_insert before insert on public.scheduled_visits
  for each row execute function app.guard_visit_insert();

-- Scheduling a visit moves its source along, in the same statement, whoever inserts it.
create function app.on_visit_scheduled() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.source_type = 'quotation' then
    update public.quotations set status = 'scheduled' where id = new.quotation_id;
  else
    update public.leads set status = 'visit_scheduled' where id = new.lead_id;
  end if;
  insert into public.sales_activity (visit_id, kind, body, meta, author_id)
  values (new.id, 'system',
          format('Scheduled for %s with %s from %s %s', app.visit_when(new.due_date, new.due_time),
                 app.admin_name(new.assigned_to), case when new.source_type = 'quotation' then 'quotation' else 'lead' end,
                 coalesce((select reference from public.quotations where id = new.quotation_id),
                          (select reference from public.leads where id = new.lead_id))),
          jsonb_build_object('assignedTo', new.assigned_to, 'dueDate', new.due_date), app.sales_actor());
  return null;
end $$;
create trigger visits_on_scheduled after insert on public.scheduled_visits
  for each row execute function app.on_visit_scheduled();

create function app.guard_visit_update() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  -- Portal requests run as `authenticated`; owners are admin and up. Migrations / SQL fixes run as the owner role.
  is_worker boolean := current_setting('role', true) = 'authenticated' and not app.has_role('admin');
begin
  if old.status = 'done' then
    perform app.sales_rule(format('Visit %s is done and can''t be changed', old.reference));
  end if;
  if (new.source_type, new.quotation_id, new.lead_id, new.reference, new.scheduled_by)
     is distinct from (old.source_type, old.quotation_id, old.lead_id, old.reference, old.scheduled_by) then
    perform app.sales_rule('A visit stays linked to the quotation or lead it was scheduled from');
  end if;
  if is_worker and (new.due_date, new.due_time, new.assigned_to, new.brief, new.customer_name, new.phone, new.email,
                    new.address_line, new.postcode, new.service_id, new.service_label)
                   is distinct from
                   (old.due_date, old.due_time, old.assigned_to, old.brief, old.customer_name, old.phone, old.email,
                    old.address_line, old.postcode, old.service_id, old.service_label) then
    perform app.sales_rule('Only the owner can reschedule, reassign or edit a visit');
  end if;
  if new.due_date is distinct from old.due_date and new.due_date < app.business_today() then
    perform app.sales_rule('The visit date can''t be in the past');
  end if;
  if new.assigned_to is distinct from old.assigned_to then
    perform app.check_visit_assignee(new.assigned_to);
  end if;
  if new.status is distinct from old.status then
    -- Only scheduled → done is possible (old.status = 'done' was refused above).
    new.completed_at := now();
    new.completed_by := coalesce(app.sales_actor(), new.completed_by);
  end if;
  return new;
end $$;
create trigger visits_guard_update before update on public.scheduled_visits
  for each row execute function app.guard_visit_update();

create function app.log_visit_change() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  actor uuid := app.sales_actor();
  line text;
begin
  if new.assigned_to is distinct from old.assigned_to then
    insert into public.sales_activity (visit_id, kind, body, meta, author_id)
    values (new.id, 'assignment', format('Reassigned from %s to %s', app.admin_name(old.assigned_to), app.admin_name(new.assigned_to)),
            jsonb_build_object('from', old.assigned_to, 'to', new.assigned_to), actor);
  end if;
  if (new.due_date, new.due_time) is distinct from (old.due_date, old.due_time) then
    insert into public.sales_activity (visit_id, kind, body, meta, author_id)
    values (new.id, 'system', format('Rescheduled from %s to %s', app.visit_when(old.due_date, old.due_time), app.visit_when(new.due_date, new.due_time)),
            jsonb_build_object('fromDate', old.due_date, 'toDate', new.due_date), actor);
  end if;
  if new.status = 'done' and old.status <> 'done' then
    insert into public.sales_activity (visit_id, kind, body, meta, author_id)
    values (new.id, 'status_change', 'Marked done: ' || new.completion_remarks, jsonb_build_object('from', old.status, 'to', new.status), actor);
    -- The owner sees the outcome on the original quotation / lead too.
    line := format('Visit %s done (%s): %s', new.reference, app.admin_name(new.completed_by), new.completion_remarks);
    insert into public.sales_activity (quotation_id, lead_id, kind, body, meta, author_id)
    values (new.quotation_id, new.lead_id, 'system', line, jsonb_build_object('visitId', new.id), actor);
  end if;
  return null;
end $$;
create trigger visits_log_change after update on public.scheduled_visits
  for each row execute function app.log_visit_change();

-- Row stamps, audit
do $$
declare t text;
begin
  foreach t in array array['quotations', 'leads', 'scheduled_visits'] loop
    perform app.install_row_triggers(format('public.%I', t)::regclass);
    perform app.install_audit(format('public.%I', t)::regclass, 'admin_only');
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Row level security and grants (spec §2.9)
-- ---------------------------------------------------------------------------
alter table public.quotations enable row level security;
alter table public.leads enable row level security;
alter table public.scheduled_visits enable row level security;
alter table public.sales_activity enable row level security;

-- Is this visit assigned to the signed-in user? (security definer: usable inside other policies)
create function app.is_my_visit(p_visit uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (select 1 from public.scheduled_visits where id = p_visit and assigned_to = app.current_user_id())
$$;

-- Owners (admin and up): quotations. Customers create them through the API; nobody edits what they submitted.
create policy owner_select on public.quotations for select to authenticated using (app.has_role('admin'));
create policy owner_update on public.quotations for update to authenticated
  using (app.has_role('admin')) with check (app.has_role('admin'));
grant select on public.quotations to authenticated;
grant update (status, rejection_remarks, deleted_at) on public.quotations to authenticated;

-- Owners: leads (manual leads, contact corrections, status).
create policy owner_select on public.leads for select to authenticated using (app.has_role('admin'));
create policy owner_insert on public.leads for insert to authenticated with check (app.has_role('admin'));
create policy owner_update on public.leads for update to authenticated
  using (app.has_role('admin')) with check (app.has_role('admin'));
grant select, insert on public.leads to authenticated;
grant update (full_name, email, email_normalized, phone, phone_e164, postcode, service_id, service_label, status,
              not_interested_reason, last_contacted_at, deleted_at)
  on public.leads to authenticated;

-- Visits: owners see and manage all; a worker sees and completes only their own.
create policy owner_or_assignee_select on public.scheduled_visits for select to authenticated
  using (app.has_role('admin') or assigned_to = app.current_user_id());
create policy owner_insert on public.scheduled_visits for insert to authenticated with check (app.has_role('admin'));
create policy owner_or_assignee_update on public.scheduled_visits for update to authenticated
  using (app.has_role('admin') or assigned_to = app.current_user_id())
  with check (app.has_role('admin') or assigned_to = app.current_user_id());
grant select, insert on public.scheduled_visits to authenticated;
grant update (due_date, due_time, assigned_to, brief, customer_name, phone, email, address_line, postcode,
              service_label, status, completion_remarks)
  on public.scheduled_visits to authenticated;

-- Activity: owners everything; workers only on their own visits. People add notes as themselves.
create policy owner_or_assignee_select on public.sales_activity for select to authenticated
  using (app.has_role('admin') or (visit_id is not null and app.is_my_visit(visit_id)));
create policy author_insert on public.sales_activity for insert to authenticated
  with check (author_id = app.current_user_id() and kind in ('note', 'call', 'email')
              and (app.has_role('admin') or (visit_id is not null and app.is_my_visit(visit_id))));
grant select, insert on public.sales_activity to authenticated;

-- The API's own role: public submissions (quotations, leads) and lead de-duplication.
create policy api_select on public.quotations for select to nxtgen_api using (true);
create policy api_insert on public.quotations for insert to nxtgen_api with check (true);
grant select, insert on public.quotations to nxtgen_api;
create policy api_select on public.leads for select to nxtgen_api using (true);
create policy api_insert on public.leads for insert to nxtgen_api with check (true);
create policy api_update on public.leads for update to nxtgen_api using (true) with check (true);
grant select, insert on public.leads to nxtgen_api;
grant update (submission_count, last_submitted_at, message, attribution) on public.leads to nxtgen_api;
create policy api_select on public.scheduled_visits for select to nxtgen_api using (true);
grant select on public.scheduled_visits to nxtgen_api;
create policy api_select on public.sales_activity for select to nxtgen_api using (true);
create policy api_insert on public.sales_activity for insert to nxtgen_api with check (author_id is null);
grant select, insert on public.sales_activity to nxtgen_api;

revoke update, delete, truncate on public.sales_activity from public, anon, authenticated, nxtgen_api;
grant usage on all sequences in schema public to authenticated, nxtgen_api;
grant execute on function app.is_my_visit(uuid) to authenticated, nxtgen_api;

-- Workers queue notifications too (visit completed), so any portal user may write to the outbox.
drop policy admin_insert on public.outbox_events;
create policy portal_insert on public.outbox_events for insert to authenticated with check (app.has_role('worker'));

-- ---------------------------------------------------------------------------
-- 6. Notifications (the bell): no bookings; tell owners when a visit is done
-- ---------------------------------------------------------------------------
alter table public.admin_notifications drop constraint admin_notifications_kind_check;
alter table public.admin_notifications add constraint admin_notifications_kind_check
  check (kind in ('callback', 'enquiry', 'lead', 'quotation', 'visit_completed', 'review'));

create or replace function app.admin_notification_for(e public.outbox_events)
returns public.admin_notifications
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
declare
  n   public.admin_notifications;
  p   jsonb := e.payload;
  l   record;
  r   record;
  who text;
begin
  n.source_event_id := e.id;
  n.created_at := e.created_at;
  case e.topic
    when 'lead.created' then
      select full_name, email, phone, source, message into l from public.leads where id = e.aggregate_id::uuid;
      if not found then return null; end if;
      who := coalesce(nullif(l.full_name, ''), 'Someone');
      n.link := '/leads/' || e.aggregate_id;
      if l.source = 'callback' then
        n.kind := 'callback';
        n.title := who || ' asked for a call back';
        n.body := coalesce(l.phone, '');
      elsif l.source = 'contact_form' then
        n.kind := 'enquiry';
        n.title := 'New enquiry from ' || who;
        n.body := left(regexp_replace(coalesce(l.message, ''), '\s+', ' ', 'g'), 140);
      else
        n.kind := 'lead';
        n.title := 'New lead: ' || who;
        n.body := coalesce(l.phone, l.email, '');
      end if;
    when 'quotation.submitted' then
      n.kind := 'quotation';
      n.title := 'Quotation ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
      n.body := coalesce(p ->> 'postcode', '');
      n.link := '/quotations/' || e.aggregate_id;
    when 'visit.completed' then
      n.kind := 'visit_completed';
      n.title := coalesce(p ->> 'completedByName', 'Someone') || ' finished visit ' || coalesce(p ->> 'reference', '');
      n.body := coalesce(p ->> 'customerName', '') || coalesce(' · ' || left(p ->> 'remarks', 120), '');
      n.link := '/visits/' || e.aggregate_id;
    when 'review.submitted' then
      select author_name, rating into r from public.reviews where id = e.aggregate_id::uuid;
      n.kind := 'review';
      n.title := coalesce(r.rating::text, p ->> 'rating', '?') || '★ review from ' || coalesce(nullif(r.author_name, ''), 'a customer');
      n.body := 'Waiting for your approval';
      n.link := '/reviews?status=pending';
    else
      return null;
  end case;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- 7. The website's quotation form. Fresh databases get it here (it used to come from seed.sql).
--    An existing "quote" form keeps its published version; it gains a draft Address field the
--    owner can publish from the Form designer, so visits carry an address.
-- ---------------------------------------------------------------------------
do $$
declare
  f_id uuid;
  v_id uuid := gen_random_uuid();
  doc jsonb;
begin
  select id into f_id from public.quotation_forms where key = 'quote' and deleted_at is null;
  if f_id is not null then
    if not exists (select 1 from public.quotation_form_fields where form_id = f_id and maps_to = 'address_line')
       and not exists (select 1 from public.quotation_form_fields where form_id = f_id and key = 'address') then
      insert into public.quotation_form_fields (form_id, key, label, type, placeholder, validation, maps_to, width, sort_order, is_published)
      values (f_id, 'address', 'Address', 'text', '12 High Street, Nottingham', '{"required":true,"maxLength":300}',
              'address_line', 'full', 45, false);
    end if;
    return;
  end if;

  insert into public.quotation_forms (key, name, description)
  values ('quote', 'Get a quote', 'Quotation request form on the website') returning id into f_id;

  insert into public.quotation_form_fields (form_id, key, label, type, placeholder, options, validation, conditions, maps_to, width, sort_order, is_published) values
    (f_id, 'full_name', 'Full name', 'text', 'Jane Smith', '[]', '{"required":true,"maxLength":120}', null, 'customer_name', 'half', 10, true),
    (f_id, 'phone', 'Phone', 'phone', '07700 900000', '[]', '{"required":true}', null, 'phone', 'half', 20, true),
    (f_id, 'email', 'Email', 'email', 'jane@example.com', '[]', '{"required":true}', null, 'email', 'half', 30, true),
    (f_id, 'postcode', 'Postcode', 'postcode', 'NG1 1AA', '[]', '{"required":true}', null, 'postcode', 'half', 40, true),
    (f_id, 'address', 'Address', 'text', '12 High Street, Nottingham', '[]', '{"required":true,"maxLength":300}', null, 'address_line', 'full', 45, true),
    (f_id, 'service', 'What do you need?', 'select', '', '[{"value":"installation","label":"New installation"},{"value":"servicing","label":"Servicing"},{"value":"repairs","label":"Repair"}]', '{"required":true}', null, 'service_id', 'full', 50, true),
    (f_id, 'rooms', 'How many rooms?', 'number', '', '[]', '{"required":true,"min":1,"max":20,"step":1}', '{"mode":"all","rules":[{"field":"service","op":"eq","value":"installation"}]}', null, 'half', 60, true),
    (f_id, 'property_type', 'Property type', 'radio', '', '[{"value":"house","label":"House"},{"value":"flat","label":"Flat"},{"value":"commercial","label":"Commercial"}]', '{"required":true}', null, null, 'half', 70, true),
    (f_id, 'preferred_date', 'Preferred visit date', 'date', '', '[]', '{"minDate":"today"}', null, null, 'half', 80, true),
    (f_id, 'message', 'Anything else?', 'textarea', '', '[]', '{"maxLength":2000}', null, 'message', 'full', 100, true),
    (f_id, 'consent', 'I agree to be contacted about my enquiry', 'checkbox', '', '[]', '{"required":true}', null, null, 'full', 110, true);

  select jsonb_build_object('formKey', 'quote', 'versionNo', 1, 'title', 'Get a quote',
                            'description', 'Quotation request form on the website',
                            'successMessage', 'Thanks! We will be in touch shortly.',
                            'fields', jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                              'key', key, 'label', label, 'type', type, 'placeholder', nullif(placeholder, ''),
                              'helpText', nullif(help_text, ''),
                              'options', case when jsonb_array_length(options) > 0 then options end,
                              'validation', validation, 'conditions', conditions, 'mapsTo', maps_to, 'width', width))
                            order by sort_order))
    into doc
    from public.quotation_form_fields where form_id = f_id and is_published;

  insert into public.quotation_form_versions (id, form_id, version_no, schema, checksum, changelog)
  values (v_id, f_id, 1, doc, encode(sha256(convert_to(doc::text, 'UTF8')), 'hex'), 'Initial version');
  update public.quotation_forms set current_version_id = v_id where id = f_id;
end $$;

-- ---------------------------------------------------------------------------
-- 8. Quote page copy: the launch text promised a live price, which the quotation form doesn't give.
--    Only replaced while it is still the untouched launch text (edits made in Site settings are kept).
-- ---------------------------------------------------------------------------
update public.site_settings
   set data = jsonb_set(jsonb_set(data, '{content,quotePage,intro}', to_jsonb('Tell us what you need and we’ll arrange a free, no-obligation visit, then send you a fixed quotation. It takes about two minutes.'::text)),
                        '{content,quotePage,title}', to_jsonb('Get Your *Air Con* Quote'::text))
 where data #>> '{content,quotePage,intro}' = 'Answer a few quick questions and watch your price update live. It takes about two minutes and there’s no obligation.';
