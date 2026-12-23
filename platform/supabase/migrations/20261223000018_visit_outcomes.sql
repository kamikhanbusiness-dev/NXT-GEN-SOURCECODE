-- ============================================================================
-- 0018 Visit outcomes: won / lost / waiting on customer.
--
-- A done visit can now carry what the customer decided, so the Hub can report which
-- channels (Google Maps, organic search…) and which postcode districts turn into paid work.
--   outcome          won | lost | no_decision (null = not recorded yet)
--   job_value_pence  required when won (the agreed price, pence)
--   lost_reason      required when lost
--   outcome_note     optional free text
-- Only the Owner records or changes an outcome, and only on a done visit. Everything else on a
-- done visit stays frozen, as before.
-- ============================================================================

create type public.visit_outcome as enum ('won', 'lost', 'no_decision');
create type public.lost_reason as enum ('price', 'went_elsewhere', 'not_going_ahead', 'no_response', 'not_suitable', 'other');

alter table public.scheduled_visits
  add column outcome         public.visit_outcome,
  add column job_value_pence integer check (job_value_pence between 0 and 100000000),
  add column lost_reason     public.lost_reason,
  add column outcome_note    text not null default '' check (length(outcome_note) <= 1000),
  add column outcome_at      timestamptz,
  add column outcome_by      uuid references public.admin_users (id),
  add constraint visits_outcome_after_done check (outcome is null or status = 'done'),
  add constraint visits_outcome_won_value check ((outcome is not distinct from 'won') = (job_value_pence is not null)),
  add constraint visits_outcome_lost_reason check ((outcome is not distinct from 'lost') = (lost_reason is not null)),
  add constraint visits_outcome_stamped check ((outcome is null) = (outcome_at is null));

create index visits_outcome_idx on public.scheduled_visits (outcome, completed_at desc) where status = 'done';

-- Guard: a done visit is frozen except for its outcome; only owners touch the outcome.
create or replace function app.guard_visit_update() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  -- Portal requests run as `authenticated`; owners are admin and up. Migrations / SQL fixes run as the owner role.
  is_worker boolean := current_setting('role', true) = 'authenticated' and not app.has_role('admin');
  outcome_changed boolean :=
    (new.outcome, new.job_value_pence, new.lost_reason, new.outcome_note)
    is distinct from (old.outcome, old.job_value_pence, old.lost_reason, old.outcome_note);
begin
  if old.status = 'done'
     and (new.status, new.due_date, new.due_time, new.assigned_to, new.brief, new.customer_name, new.phone, new.email,
          new.address_line, new.postcode, new.service_id, new.service_label, new.completion_remarks,
          new.completed_at, new.completed_by)
         is distinct from
         (old.status, old.due_date, old.due_time, old.assigned_to, old.brief, old.customer_name, old.phone, old.email,
          old.address_line, old.postcode, old.service_id, old.service_label, old.completion_remarks,
          old.completed_at, old.completed_by) then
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
  if outcome_changed then
    if is_worker then
      perform app.sales_rule('Only the owner can record whether a visit was won or lost');
    end if;
    if new.status <> 'done' or old.status <> 'done' then
      perform app.sales_rule('Mark the visit done before recording the outcome');
    end if;
    if new.outcome is null then
      new.outcome_at := null;
      new.outcome_by := null;
    else
      new.outcome_at := now();
      new.outcome_by := coalesce(app.sales_actor(), new.outcome_by);
    end if;
  elsif (new.outcome_at, new.outcome_by) is distinct from (old.outcome_at, old.outcome_by) then
    perform app.sales_rule('The outcome time and author are set automatically');
  end if;
  if new.due_date is distinct from old.due_date and new.due_date < app.business_today() then
    perform app.sales_rule('The visit date can''t be in the past');
  end if;
  if new.assigned_to is distinct from old.assigned_to then
    perform app.check_visit_assignee(new.assigned_to);
  end if;
  if new.status is distinct from old.status then
    -- Only scheduled → done is possible (changing a done visit's status was refused above).
    new.completed_at := now();
    new.completed_by := coalesce(app.sales_actor(), new.completed_by);
  end if;
  return new;
end $$;

-- Human-readable outcome line for the activity timeline.
create function app.visit_outcome_line(v public.scheduled_visits) returns text
language sql immutable
set search_path = pg_catalog, public
as $$
  select case v.outcome
    when 'won' then 'Won: ' || to_char(v.job_value_pence / 100.0, 'FM£999,999,990.00')
    when 'lost' then 'Lost: ' || case v.lost_reason
      when 'price' then 'price too high'
      when 'went_elsewhere' then 'went with someone else'
      when 'not_going_ahead' then 'not going ahead'
      when 'no_response' then 'stopped replying'
      when 'not_suitable' then 'not suitable for the property'
      else 'other reason' end
    when 'no_decision' then 'Waiting on the customer''s decision'
    else 'Outcome cleared' end
  || case when btrim(v.outcome_note) <> '' then ' (' || btrim(v.outcome_note) || ')' else '' end
$$;

create or replace function app.log_visit_change() returns trigger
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
  if (new.outcome, new.job_value_pence, new.lost_reason, new.outcome_note)
     is distinct from (old.outcome, old.job_value_pence, old.lost_reason, old.outcome_note) then
    line := app.visit_outcome_line(new);
    insert into public.sales_activity (visit_id, kind, body, meta, author_id)
    values (new.id, 'status_change', line, jsonb_build_object('outcome', new.outcome, 'previous', old.outcome), actor);
    insert into public.sales_activity (quotation_id, lead_id, kind, body, meta, author_id)
    values (new.quotation_id, new.lead_id, 'system', format('Visit %s: %s', new.reference, line),
            jsonb_build_object('visitId', new.id, 'outcome', new.outcome), actor);
  end if;
  return null;
end $$;

grant update (outcome, job_value_pence, lost_reason, outcome_note) on public.scheduled_visits to authenticated;
