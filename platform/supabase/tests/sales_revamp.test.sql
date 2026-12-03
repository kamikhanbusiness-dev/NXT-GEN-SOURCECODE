-- Sales rules and access (migration 20261203000012, docs/SALES-REVAMP-SPEC.md §2.8–2.9).
-- Run against a scratch database that has every migration applied:
--   psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/sales_revamp.test.sql
-- Everything runs in one transaction that is rolled back, so it leaves no data behind.
-- Any failed expectation raises an exception and stops the script.

begin;

create function pg_temp.expect(actual text, expected text, what text) returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAIL %: expected %, got %', what, expected, actual;
  end if;
  raise notice 'ok  %', what;
end $$;

-- Runs a statement that must be refused by a sales rule, a constraint or row-level security.
-- `must_mention` (optional) must appear in the error, so a test can't pass because of an unrelated rule.
create function pg_temp.expect_refused(stmt text, what text, must_mention text default null) returns void language plpgsql as $$
declare
  hint text;
  cname text;
begin
  begin
    execute stmt;
  exception when others then
    get stacked diagnostics hint = pg_exception_hint, cname = constraint_name;
    if must_mention is not null and position(must_mention in coalesce(sqlerrm, '') || ' ' || coalesce(cname, '')) = 0 then
      raise exception 'FAIL %: refused for another reason: %', what, sqlerrm;
    end if;
    if hint in ('INVALID_TRANSITION', 'IMMUTABLE_RECORD') or sqlstate in ('23505', '23514', '42501') then
      raise notice 'ok  % (refused: %)', what, sqlerrm;
      return;
    end if;
    raise;
  end;
  raise exception 'FAIL %: statement was allowed', what;
end $$;

-- How many rows a statement touched (RLS hides rows silently instead of raising).
create function pg_temp.affected(stmt text) returns text language plpgsql as $$
declare n int;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n::text;
end $$;

create function pg_temp.claims(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;

-- People -----------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000f001', 'owner@sales.test'),
  ('00000000-0000-4000-8000-00000000f002', 'worker1@sales.test'),
  ('00000000-0000-4000-8000-00000000f003', 'worker2@sales.test'),
  ('00000000-0000-4000-8000-00000000f004', 'inactive@sales.test');
insert into public.admin_users (id, email, full_name, role_key) values
  ('00000000-0000-4000-8000-00000000f001', 'owner@sales.test', 'Olive Owner', 'super_admin'),
  ('00000000-0000-4000-8000-00000000f002', 'worker1@sales.test', 'Wes Worker', 'worker'),
  ('00000000-0000-4000-8000-00000000f003', 'worker2@sales.test', 'Wanda Worker', 'worker'),
  ('00000000-0000-4000-8000-00000000f004', 'inactive@sales.test', 'Ivy Inactive', 'worker');
update public.admin_users set is_active = false where id = '00000000-0000-4000-8000-00000000f004';

-- Only two kinds of user can exist (migration 0013): Worker and Owner (super_admin).
select pg_temp.expect_refused($$update public.admin_users set role_key = 'viewer' where id = '00000000-0000-4000-8000-00000000f004'$$,
  'viewer / editor / admin can''t be given to anyone', 'admin_users_role_assignable');

-- Website submissions (as the API would insert them) -------------------------------------------------
insert into public.quotations (id, form_id, form_version_id, customer_name, phone_e164, phone, address_line, postcode)
select ('00000000-0000-4000-8000-0000000000b' || n)::uuid, f.id, f.current_version_id, 'Customer ' || n, '+447912345678', '07912 345678', n || ' High St', 'NG1 1AA'
  from public.quotation_forms f, generate_series(1, 4) n
 where f.key = 'quote' and f.deleted_at is null;
insert into public.leads (id, full_name, email, email_normalized, source) values
  ('00000000-0000-4000-8000-0000000000a1', 'Lead One', 'one@example.com', 'one@example.com', 'contact_form'),
  ('00000000-0000-4000-8000-0000000000a2', 'Lead Two', 'two@example.com', 'two@example.com', 'callback'),
  ('00000000-0000-4000-8000-0000000000a3', 'Lead Three', 'three@example.com', 'three@example.com', 'contact_form');

select pg_temp.expect((select count(*)::text from public.quotations where reference ~ '^Q-\d{4}-\d{6}$' and id::text like '%-0000000000b%'), '4', 'quotations get Q- references');
select pg_temp.expect((select reference ~ '^L-\d{4}-\d{6}$' from public.leads where id = '00000000-0000-4000-8000-0000000000a1')::text, 'true', 'leads get L- references');

-- Wizard quotations (source website_quote) have no form; Form designer ones must name theirs (migration 0014).
insert into public.quotations (source, customer_name, phone_e164, phone, answers)
values ('website_quote', 'Wizard Customer', '+447912345679', '07912 345679', '{"estimate": {"installMin": 1600, "installMax": 2200}}');
select pg_temp.expect_refused($$insert into public.quotations (source, customer_name, phone_e164) values ('form', 'No Form', '+447912345670')$$,
  'a form quotation must name its form', 'quotations_form_source');

-- 1. Workers see no quotations or leads ---------------------------------------------------------------
set local role authenticated;
select pg_temp.claims('00000000-0000-4000-8000-00000000f002');
select pg_temp.expect((select count(*)::text from public.quotations), '0', 'worker sees no quotations');
select pg_temp.expect((select count(*)::text from public.leads), '0', 'worker sees no leads');
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, quotation_id, due_date, assigned_to, customer_name)
  values ('quotation', '00000000-0000-4000-8000-0000000000b1', current_date + 1, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'worker cannot schedule a visit');

-- 2. Owner schedules a visit from a quotation -----------------------------------------------------------
select pg_temp.claims('00000000-0000-4000-8000-00000000f001');
insert into public.scheduled_visits (id, source_type, quotation_id, due_date, due_time, assigned_to, customer_name, phone, address_line, postcode)
values ('00000000-0000-4000-8000-0000000000c1', 'quotation', '00000000-0000-4000-8000-0000000000b1', current_date + 2, '09:30',
        '00000000-0000-4000-8000-00000000f002', 'Customer 1', '07912 345678', '1 High St', 'NG1 1AA');
select pg_temp.expect((select status::text from public.quotations where id = '00000000-0000-4000-8000-0000000000b1'), 'scheduled', 'visit moves the quotation to Scheduled');
select pg_temp.expect((select (decided_by = '00000000-0000-4000-8000-00000000f001')::text from public.quotations where id = '00000000-0000-4000-8000-0000000000b1'), 'true', 'decided_by = the owner');
select pg_temp.expect((select (scheduled_by = '00000000-0000-4000-8000-00000000f001')::text from public.scheduled_visits where id = '00000000-0000-4000-8000-0000000000c1'), 'true', 'scheduled_by = the owner');
select pg_temp.expect((select count(*)::text from public.sales_activity where quotation_id = '00000000-0000-4000-8000-0000000000b1' and kind = 'status_change' and body like 'Visit V-% scheduled for % with Wes Worker'), '1', 'quotation timeline names the visit and assignee');

select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, quotation_id, due_date, assigned_to, customer_name)
  values ('quotation', '00000000-0000-4000-8000-0000000000b1', current_date + 3, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'second visit for the same quotation refused', 'New quotation');
select pg_temp.expect_refused($$update public.quotations set status = 'rejected', rejection_remarks = 'x' where id = '00000000-0000-4000-8000-0000000000b1'$$,
  'scheduled quotation cannot be rejected', 'already scheduled');
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, quotation_id, due_date, assigned_to, customer_name)
  values ('quotation', '00000000-0000-4000-8000-0000000000b2', current_date - 1, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'visit date in the past refused', 'past');
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, quotation_id, due_date, assigned_to, customer_name)
  values ('quotation', '00000000-0000-4000-8000-0000000000b2', current_date + 1, '00000000-0000-4000-8000-00000000f004', 'x')$$,
  'visit cannot be assigned to an inactive worker', 'Worker or Owner');
select pg_temp.expect_refused($$update public.quotations set status = 'scheduled' where id = '00000000-0000-4000-8000-0000000000b2'$$,
  'Scheduled without a visit refused', 'Schedule a visit');
select pg_temp.expect_refused($$update public.quotations set customer_name = 'Changed' where id = '00000000-0000-4000-8000-0000000000b2'$$,
  'owner cannot edit what the customer submitted');

-- 3. Reject needs remarks; expire; both final ------------------------------------------------------------
select pg_temp.expect_refused($$update public.quotations set status = 'rejected' where id = '00000000-0000-4000-8000-0000000000b2'$$,
  'reject without remarks refused', 'quotations_rejected_has_remarks');
update public.quotations set status = 'rejected', rejection_remarks = 'Outside our area' where id = '00000000-0000-4000-8000-0000000000b2';
select pg_temp.expect((select body from public.sales_activity where quotation_id = '00000000-0000-4000-8000-0000000000b2' and kind = 'status_change'), 'Rejected: Outside our area', 'rejection logged with remarks');
update public.quotations set status = 'expired' where id = '00000000-0000-4000-8000-0000000000b3';
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, quotation_id, due_date, assigned_to, customer_name)
  values ('quotation', '00000000-0000-4000-8000-0000000000b3', current_date + 1, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'cannot schedule from an expired quotation', 'New quotation');
select pg_temp.expect_refused($$update public.quotations set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b2'$$,
  'only New quotations can be deleted', 'Only a New quotation');
update public.quotations set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b4';
select pg_temp.expect((select (deleted_at is not null)::text from public.quotations where id = '00000000-0000-4000-8000-0000000000b4'), 'true', 'New quotation can be soft-deleted (spam)');

-- 4. Another worker can't see or touch the visit -----------------------------------------------------------
select pg_temp.claims('00000000-0000-4000-8000-00000000f003');
select pg_temp.expect((select count(*)::text from public.scheduled_visits), '0', 'worker 2 sees no visits of worker 1');
select pg_temp.expect(pg_temp.affected($$update public.scheduled_visits set status = 'done', completion_remarks = 'x' where id = '00000000-0000-4000-8000-0000000000c1'$$),
  '0', 'worker 2 cannot complete worker 1''s visit');
select pg_temp.expect((select count(*)::text from public.sales_activity), '0', 'worker 2 sees no activity');

-- 5. The assignee works the visit ------------------------------------------------------------------------
select pg_temp.claims('00000000-0000-4000-8000-00000000f002');
select pg_temp.expect((select count(*)::text from public.scheduled_visits), '1', 'worker 1 sees their visit');
select pg_temp.expect_refused($$update public.scheduled_visits set due_date = current_date + 5 where id = '00000000-0000-4000-8000-0000000000c1'$$,
  'worker cannot reschedule', 'Only the owner');
select pg_temp.expect_refused($$update public.scheduled_visits set assigned_to = '00000000-0000-4000-8000-00000000f003' where id = '00000000-0000-4000-8000-0000000000c1'$$,
  'worker cannot reassign');
insert into public.sales_activity (visit_id, kind, body, author_id)
values ('00000000-0000-4000-8000-0000000000c1', 'note', 'On my way', '00000000-0000-4000-8000-00000000f002');
select pg_temp.expect_refused($$insert into public.sales_activity (quotation_id, kind, body, author_id)
  values ('00000000-0000-4000-8000-0000000000b1', 'note', 'peek', '00000000-0000-4000-8000-00000000f002')$$,
  'worker cannot write on the quotation');
select pg_temp.expect_refused($$insert into public.sales_activity (visit_id, kind, body, author_id)
  values ('00000000-0000-4000-8000-0000000000c1', 'note', 'as someone else', '00000000-0000-4000-8000-00000000f001')$$,
  'notes are written as yourself');
select pg_temp.expect_refused($$update public.scheduled_visits set status = 'done' where id = '00000000-0000-4000-8000-0000000000c1'$$,
  'done without remarks refused', 'visits_done_consistent');
update public.scheduled_visits set status = 'done', completion_remarks = 'Surveyed two rooms, quote to follow'
 where id = '00000000-0000-4000-8000-0000000000c1';
select pg_temp.expect((select (completed_by = '00000000-0000-4000-8000-00000000f002' and completed_at is not null)::text
                         from public.scheduled_visits where id = '00000000-0000-4000-8000-0000000000c1'), 'true', 'completion stamped with the worker');

reset role;
select pg_temp.expect((select count(*)::text from public.sales_activity where quotation_id = '00000000-0000-4000-8000-0000000000b1'
                         and body like 'Visit V-% done (Wes Worker): Surveyed two rooms%'), '1', 'remarks copied to the quotation timeline');
set local role authenticated;
select pg_temp.claims('00000000-0000-4000-8000-00000000f001');
select pg_temp.expect_refused($$update public.scheduled_visits set brief = 'late edit' where id = '00000000-0000-4000-8000-0000000000c1'$$,
  'a done visit is final, even for the owner', 'is done');

-- 6. Leads -----------------------------------------------------------------------------------------------
update public.leads set status = 'contacted' where id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.expect((select (last_contacted_at is not null and closed_at is null)::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'), 'true', 'contacted stamps last_contacted_at');
select pg_temp.expect_refused($$update public.leads set status = 'new' where id = '00000000-0000-4000-8000-0000000000a1'$$,
  'lead cannot go back to New', 'can''t move');
insert into public.scheduled_visits (id, source_type, lead_id, due_date, assigned_to, customer_name)
values ('00000000-0000-4000-8000-0000000000c2', 'lead', '00000000-0000-4000-8000-0000000000a1', current_date, '00000000-0000-4000-8000-00000000f001', 'Lead One');
select pg_temp.expect((select status::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'), 'visit_scheduled', 'visit moves the lead to Visit scheduled (owner can assign themself)');
select pg_temp.expect((select (closed_at is not null)::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'), 'true', 'visit_scheduled closes the lead');
select pg_temp.expect_refused($$update public.leads set status = 'not_interested' where id = '00000000-0000-4000-8000-0000000000a1'$$,
  'visit_scheduled is final');
update public.leads set status = 'not_interested', not_interested_reason = 'Too expensive' where id = '00000000-0000-4000-8000-0000000000a2';
select pg_temp.expect((select body from public.sales_activity where lead_id = '00000000-0000-4000-8000-0000000000a2' and kind = 'status_change'),
  'Marked not interested: Too expensive', 'not interested logged with reason');
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, lead_id, due_date, assigned_to, customer_name)
  values ('lead', '00000000-0000-4000-8000-0000000000a2', current_date + 1, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'cannot schedule from a not-interested lead', 'New or Contacted');
select pg_temp.expect_refused($$update public.leads set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000a2'$$,
  'only New leads can be deleted', 'Only a New lead');
select pg_temp.expect_refused($$insert into public.scheduled_visits (source_type, lead_id, quotation_id, due_date, assigned_to, customer_name)
  values ('lead', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000b2', current_date + 1, '00000000-0000-4000-8000-00000000f002', 'x')$$,
  'a visit has exactly one source', 'visits_one_source');

-- 7. Reassignment and rescheduling are logged on the visit ----------------------------------------------------
reset role;
insert into public.scheduled_visits (id, source_type, lead_id, due_date, assigned_to, customer_name)
values ('00000000-0000-4000-8000-0000000000c3', 'lead', '00000000-0000-4000-8000-0000000000a3', current_date + 1, '00000000-0000-4000-8000-00000000f002', 'Lead Three');
set local role authenticated;
select pg_temp.claims('00000000-0000-4000-8000-00000000f001');
update public.scheduled_visits set assigned_to = '00000000-0000-4000-8000-00000000f003', due_date = current_date + 4
 where id = '00000000-0000-4000-8000-0000000000c3';
select pg_temp.expect((select string_agg(kind::text, ',' order by kind) from public.sales_activity where visit_id = '00000000-0000-4000-8000-0000000000c3'),
  'assignment,system,system', 'reassign + reschedule logged');

-- 8. Activity is append-only -------------------------------------------------------------------------------
reset role;
select pg_temp.expect_refused($$update public.sales_activity set body = 'edited' where visit_id = '00000000-0000-4000-8000-0000000000c1'$$,
  'activity cannot be edited, even by the database owner', 'immutable');
select pg_temp.expect_refused($$delete from public.sales_activity where visit_id = '00000000-0000-4000-8000-0000000000c1'$$,
  'activity cannot be deleted', 'immutable');

rollback;
