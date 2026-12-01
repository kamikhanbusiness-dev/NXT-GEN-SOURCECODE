-- ---------------------------------------------------------------------------
-- Sales pipeline: lead → quotation → accepted → booked job → completed.
--
-- The database is the single source of truth for how these stay in step, so every path that
-- changes a quotation or an appointment (API, nightly expiry job, a manual SQL fix) keeps the
-- lead in sync. See docs/BUSINESS-RULES.md #20.
--
--   Lead status follows its pipeline once it has one:
--     won        any accepted quotation, or any pending/confirmed/completed appointment
--     proposal   any quotation sent to the customer (quoted)
--     qualified  any quotation being prepared (new / in_review)
--     lost       it had quotations/appointments, but all are rejected / expired / cancelled / no-show
--   A lead with no quotations or appointments keeps its manual status (new / contacted / qualified / lost).
--   'duplicate' leads are left alone.
--
--   converted_quotation_id   = the latest accepted quotation
--   converted_appointment_id = the latest live or completed appointment
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------- integrity

-- New quotations and appointments always belong to a lead (existing rows are not re-checked).
alter table public.quotations
  add constraint quotations_lead_required check (lead_id is not null) not valid;
alter table public.appointments
  add constraint appointments_lead_required check (lead_id is not null) not valid;

-- One live job per quotation (a cancelled or no-show job can be re-booked).
create unique index appointments_one_active_per_quotation
  on public.appointments (quotation_id)
  where quotation_id is not null and status in ('pending', 'confirmed') and deleted_at is null;
create index appointments_quotation_idx on public.appointments (quotation_id) where quotation_id is not null;

-- An appointment linked to a quotation: the quotation must be accepted and not deleted, and the
-- appointment belongs to the quotation's lead (filled in when missing, rejected when different).
create or replace function app.guard_appointment_quotation() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  q record;
begin
  if new.quotation_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.quotation_id is not distinct from old.quotation_id and new.lead_id is not distinct from old.lead_id then
    return new;
  end if;
  select id, status, lead_id, deleted_at, reference into q from public.quotations where id = new.quotation_id;
  if q.id is null or q.deleted_at is not null then
    raise exception 'That quotation no longer exists' using hint = 'PIPELINE_RULE';
  end if;
  if q.status <> 'accepted' then
    raise exception 'Only an accepted quotation can be booked (% is %)', q.reference, q.status using hint = 'PIPELINE_RULE';
  end if;
  if new.lead_id is null then
    new.lead_id := q.lead_id;
  elsif q.lead_id is not null and new.lead_id <> q.lead_id then
    raise exception 'The booking and quotation % belong to different leads', q.reference using hint = 'PIPELINE_RULE';
  end if;
  return new;
end $$;

create trigger appointments_guard_quotation
  before insert or update of quotation_id, lead_id on public.appointments
  for each row execute function app.guard_appointment_quotation();

-- Quotations: the lead can't be swapped once set, and an accepted quotation (or one with a live
-- job) can't be deleted, so a booked job never loses its paperwork.
create or replace function app.guard_quotation_pipeline() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if old.lead_id is not null and new.lead_id is distinct from old.lead_id then
    raise exception 'A quotation stays with the lead it was created for' using hint = 'PIPELINE_RULE';
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    if old.status = 'accepted' then
      raise exception 'An accepted quotation can''t be deleted' using hint = 'PIPELINE_RULE';
    end if;
    if exists (select 1 from public.appointments a
                where a.quotation_id = old.id and a.status in ('pending', 'confirmed') and a.deleted_at is null) then
      raise exception 'Cancel the booked job before deleting this quotation' using hint = 'PIPELINE_RULE';
    end if;
  end if;
  return new;
end $$;

create trigger quotations_guard_pipeline
  before update of lead_id, deleted_at on public.quotations
  for each row execute function app.guard_quotation_pipeline();

-- ---------------------------------------------------------------- slot capacity
-- Claiming / releasing a place in a slot only ever moves booked_count. Staff who may book and
-- cancel jobs (editors) must not need full control of slots (admin), and an RLS-filtered update
-- must never look like "the slot is full" or silently skip a release. So both go through these
-- functions, which only the API's own connection may call (BUSINESS-RULES #8 still holds: the
-- claim is one atomic UPDATE with the capacity check).
create or replace function app.claim_slot(p_slot_id uuid) returns boolean
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  claimed uuid;
begin
  if session_user <> 'nxtgen_api' and not app.has_role('editor') then
    raise exception 'Not allowed to book slots' using errcode = '42501';
  end if;
  update public.availability_slots
     set booked_count = booked_count + 1
   where id = p_slot_id and not is_blocked and deleted_at is null and booked_count < capacity and starts_at > now()
  returning id into claimed;
  return claimed is not null;
end $$;

create or replace function app.release_slot(p_slot_id uuid) returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if session_user <> 'nxtgen_api' and not app.has_role('editor') then
    raise exception 'Not allowed to release slots' using errcode = '42501';
  end if;
  update public.availability_slots set booked_count = greatest(booked_count - 1, 0) where id = p_slot_id;
end $$;

revoke all on function app.claim_slot(uuid), app.release_slot(uuid) from public;
grant execute on function app.claim_slot(uuid), app.release_slot(uuid) to nxtgen_api, authenticated;

-- ---------------------------------------------------------------- lead sync

create or replace function app.sync_lead_pipeline(p_lead_id uuid) returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  l record;
  n_quotes int;
  n_appts int;
  derived public.lead_status;
  reason text;
  conv_q uuid;
  conv_a uuid;
begin
  if p_lead_id is null then
    return;
  end if;
  select id, status, lost_reason, converted_quotation_id, converted_appointment_id
    into l from public.leads where id = p_lead_id and deleted_at is null for update;
  if l.id is null then
    return;
  end if;

  select count(*) into n_quotes from public.quotations where lead_id = p_lead_id and deleted_at is null;
  select count(*) into n_appts from public.appointments where lead_id = p_lead_id and deleted_at is null;

  select id into conv_q from public.quotations
   where lead_id = p_lead_id and deleted_at is null and status = 'accepted'
   order by decided_at desc nulls last, updated_at desc limit 1;
  select id into conv_a from public.appointments
   where lead_id = p_lead_id and deleted_at is null and status in ('pending', 'confirmed', 'completed')
   order by starts_at desc limit 1;

  if l.status = 'duplicate' or (n_quotes = 0 and n_appts = 0) then
    derived := l.status; -- manual territory
  elsif conv_q is not null or conv_a is not null then
    derived := 'won';
  elsif exists (select 1 from public.quotations where lead_id = p_lead_id and deleted_at is null and status = 'quoted') then
    derived := 'proposal';
  elsif exists (select 1 from public.quotations where lead_id = p_lead_id and deleted_at is null and status in ('new', 'in_review')) then
    derived := 'qualified';
  else
    derived := 'lost';
    select case
             when exists (select 1 from public.quotations where lead_id = p_lead_id and deleted_at is null and status = 'rejected') then 'Quotation rejected'
             when exists (select 1 from public.quotations where lead_id = p_lead_id and deleted_at is null and status = 'expired') then 'Quotation expired'
             when exists (select 1 from public.appointments where lead_id = p_lead_id and deleted_at is null and status = 'no_show') then 'Customer did not show'
             else 'Booking cancelled'
           end into reason;
  end if;

  if derived is distinct from l.status
     or conv_q is distinct from l.converted_quotation_id
     or conv_a is distinct from l.converted_appointment_id then
    -- Tells the manual-status guard this change comes from the pipeline.
    perform set_config('app.pipeline_sync', 'on', true);
    update public.leads
       set status = derived,
           lost_reason = case when derived = 'lost' and l.status <> 'lost' then reason
                              when derived <> 'lost' then null
                              else lost_reason end,
           converted_quotation_id = conv_q,
           converted_appointment_id = conv_a
     where id = p_lead_id;
    perform set_config('app.pipeline_sync', 'off', true);

    if derived is distinct from l.status then
      insert into public.activity_notes (lead_id, kind, body, meta)
      values (p_lead_id, 'status_change',
              format('%s → %s (automatic%s)', l.status, derived, case when reason is not null then ': ' || reason else '' end),
              jsonb_build_object('automatic', true, 'from', l.status, 'to', derived, 'reason', reason));
    end if;
  end if;
end $$;

create or replace function app.sync_lead_pipeline_trigger() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform app.sync_lead_pipeline(new.lead_id);
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.lead_id is distinct from (case when tg_op = 'DELETE' then null else new.lead_id end) then
    perform app.sync_lead_pipeline(old.lead_id);
  end if;
  return null;
end $$;

create trigger quotations_sync_lead
  after insert or update of status, lead_id, deleted_at or delete on public.quotations
  for each row execute function app.sync_lead_pipeline_trigger();
create trigger appointments_sync_lead
  after insert or update of status, lead_id, quotation_id, starts_at, deleted_at or delete on public.appointments
  for each row execute function app.sync_lead_pipeline_trigger();

-- Staff can't hand-set the status of a lead whose pipeline drives it (only the sync can).
create or replace function app.guard_lead_status() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('app.pipeline_sync', true), 'off') <> 'on'
     and (exists (select 1 from public.quotations where lead_id = new.id and deleted_at is null)
          or exists (select 1 from public.appointments where lead_id = new.id and deleted_at is null)) then
    raise exception 'This lead''s status follows its quotations and bookings. Change the quotation or booking instead.'
      using hint = 'PIPELINE_RULE';
  end if;
  return new;
end $$;

create trigger leads_guard_status
  before update of status on public.leads
  for each row execute function app.guard_lead_status();

-- ---------------------------------------------------------------- backfill
-- Bring existing leads in line once (quotations/appointments created before this migration).
do $$
declare
  r record;
begin
  for r in
    select distinct lead_id from public.quotations where lead_id is not null
    union
    select distinct lead_id from public.appointments where lead_id is not null
  loop
    perform app.sync_lead_pipeline(r.lead_id);
  end loop;
end $$;
