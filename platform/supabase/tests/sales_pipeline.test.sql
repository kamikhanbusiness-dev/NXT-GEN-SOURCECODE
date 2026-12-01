-- Sales pipeline rules (migration 20261201000011, BUSINESS-RULES #20).
-- Run against a scratch database that has every migration applied:
--   psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/sales_pipeline.test.sql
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

-- Runs a statement that must be refused with a PIPELINE_RULE (or unique-index) error.
-- `must_mention` (optional) must appear in the error, so a test can't pass because of an unrelated rule.
create function pg_temp.expect_refused(stmt text, what text, must_mention text default null) returns void language plpgsql as $$
declare
  hint text;
  detail text;
begin
  begin
    execute stmt;
  exception when others then
    get stacked diagnostics hint = pg_exception_hint, detail = constraint_name;
    if must_mention is not null and position(must_mention in coalesce(sqlerrm, '') || ' ' || coalesce(detail, '')) = 0 then
      raise exception 'FAIL %: refused for another reason: %', what, sqlerrm;
    end if;
    if hint = 'PIPELINE_RULE' or sqlstate = '23505' or sqlstate = '23514' then
      raise notice 'ok  % (refused: %)', what, sqlerrm;
      return;
    end if;
    raise;
  end;
  raise exception 'FAIL %: statement was allowed', what;
end $$;

create function pg_temp.lead_status(id uuid) returns text language sql as $$ select status::text from public.leads where leads.id = $1 $$;

insert into public.services (id, name, slug, status) values ('00000000-0000-4000-8000-0000000000e1', 'Installation', 'pipeline-test-install', 'active');
insert into public.leads (id, full_name, email, source) values
  ('00000000-0000-4000-8000-0000000000a1', 'Pipeline Lead', 'pipeline@example.com', 'quote_form'),
  ('00000000-0000-4000-8000-0000000000a2', 'Other Lead', 'other@example.com', 'phone'),
  ('00000000-0000-4000-8000-0000000000a3', 'Walk-in Booking', 'walkin@example.com', 'booking');

-- 1. A lead with no pipeline keeps whatever staff set.
update public.leads set status = 'contacted' where id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'contacted', 'manual status allowed before any quotation');

-- 2. Quotation request → qualified, and the lead can no longer be hand-set.
insert into public.quotations (id, lead_id, customer_name, email, status)
values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Pipeline Lead', 'pipeline@example.com', 'new');
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'qualified', 'new quotation → lead qualified');
select pg_temp.expect_refused($$update public.leads set status = 'lost', lost_reason = 'x' where id = '00000000-0000-4000-8000-0000000000a1'$$,
  'manual status change refused once a quotation exists', 'follows its quotations');

-- 3. Quoted → proposal.
update public.quotations set status = 'in_review' where id = '00000000-0000-4000-8000-0000000000b1';
update public.quotations set status = 'quoted', quoted_at = now(), valid_until = current_date + 30 where id = '00000000-0000-4000-8000-0000000000b1';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'proposal', 'quoted → lead proposal');

-- 4. A job can't be booked before acceptance.
select pg_temp.expect_refused($$insert into public.appointments (quotation_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
  values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000e1', now() + interval '2 days', now() + interval '2 days 3 hours', 'Pipeline Lead', 'pipeline@example.com', 'h0', 'confirmed')$$,
  'booking a quoted (not accepted) quotation refused', 'Only an accepted quotation');

-- 5. Accepted → won, converted quotation linked.
update public.quotations set status = 'accepted', decided_at = now() where id = '00000000-0000-4000-8000-0000000000b1';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'won', 'accepted → lead won');
select pg_temp.expect((select converted_quotation_id::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'),
  '00000000-0000-4000-8000-0000000000b1', 'lead.converted_quotation_id = accepted quotation');

-- 6. Booking the job: lead filled in from the quotation, converted appointment linked.
insert into public.appointments (id, quotation_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000e1',
        now() + interval '2 days', now() + interval '2 days 3 hours', 'Pipeline Lead', 'pipeline@example.com', 'h1', 'confirmed');
select pg_temp.expect((select lead_id::text from public.appointments where id = '00000000-0000-4000-8000-0000000000c1'),
  '00000000-0000-4000-8000-0000000000a1', 'appointment takes the quotation''s lead');
select pg_temp.expect((select converted_appointment_id::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'),
  '00000000-0000-4000-8000-0000000000c1', 'lead.converted_appointment_id = booked job');

-- 7. No second live job, no cross-lead job, no deleting the paperwork.
select pg_temp.expect_refused($$insert into public.appointments (quotation_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
  values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000e1', now() + interval '5 days', now() + interval '5 days 3 hours', 'Pipeline Lead', 'pipeline@example.com', 'h2', 'confirmed')$$,
  'second live job for the same quotation refused', 'appointments_one_active_per_quotation');
select pg_temp.expect_refused($$insert into public.appointments (quotation_id, lead_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
  values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000e1', now() + interval '6 days', now() + interval '6 days 3 hours', 'Other', 'other@example.com', 'h3', 'cancelled')$$,
  'job for a different lead than the quotation refused', 'different leads');
select pg_temp.expect_refused($$update public.quotations set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b1'$$,
  'deleting an accepted quotation refused', 'accepted quotation');
select pg_temp.expect_refused($$update public.quotations set lead_id = '00000000-0000-4000-8000-0000000000a2' where id = '00000000-0000-4000-8000-0000000000b1'$$,
  'moving a quotation to another lead refused', 'stays with the lead');
select pg_temp.expect_refused($$insert into public.quotations (customer_name, email, status) values ('No lead', 'nolead@example.com', 'new')$$,
  'quotation without a lead refused', 'quotations_lead_required');
select pg_temp.expect_refused($$insert into public.appointments (service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
  values ('00000000-0000-4000-8000-0000000000e1', now() + interval '9 days', now() + interval '9 days 1 hour', 'No lead', 'nolead@example.com', 'h9', 'confirmed')$$,
  'appointment without a lead refused', 'appointments_lead_required');

-- 8. Job cancelled: still won (price agreed), converted appointment cleared, and it can be re-booked.
update public.appointments set status = 'cancelled', cancelled_at = now(), cancelled_by = 'admin' where id = '00000000-0000-4000-8000-0000000000c1';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'won', 'cancelled job on accepted quotation → still won');
select pg_temp.expect((select converted_appointment_id::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'), null, 'cancelled job unlinked from lead');
insert into public.appointments (id, quotation_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
values ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000e1',
        now() + interval '7 days', now() + interval '7 days 3 hours', 'Pipeline Lead', 'pipeline@example.com', 'h4', 'confirmed');
select pg_temp.expect((select converted_appointment_id::text from public.leads where id = '00000000-0000-4000-8000-0000000000a1'),
  '00000000-0000-4000-8000-0000000000c2', 're-booked job linked');
update public.appointments set status = 'completed' where id = '00000000-0000-4000-8000-0000000000c2';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a1'), 'won', 'completed job → won');

-- 9. Rejected / expired → lost with a reason; re-opening brings it back (also via raw SQL, like the nightly job).
insert into public.quotations (id, lead_id, customer_name, email, status, quoted_at, valid_until)
values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a2', 'Other Lead', 'other@example.com', 'quoted', now(), current_date + 30);
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a2'), 'proposal', 'second lead: quoted → proposal');
update public.quotations set status = 'expired' where id = '00000000-0000-4000-8000-0000000000b2'; -- as the nightly job does
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a2'), 'lost', 'expired (raw SQL) → lost');
select pg_temp.expect((select lost_reason from public.leads where id = '00000000-0000-4000-8000-0000000000a2'), 'Quotation expired', 'lost reason recorded');
update public.quotations set status = 'in_review' where id = '00000000-0000-4000-8000-0000000000b2';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a2'), 'qualified', 're-opened quotation → qualified');
select pg_temp.expect((select lost_reason from public.leads where id = '00000000-0000-4000-8000-0000000000a2'), null, 'lost reason cleared');
update public.quotations set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b2';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a2'), 'qualified', 'deleting the only quotation hands the status back to staff');
update public.leads set status = 'contacted' where id = '00000000-0000-4000-8000-0000000000a2';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a2'), 'contacted', 'manual status allowed again with no pipeline');

-- 10. A direct booking (no quotation): booked → won; cancelled → lost.
insert into public.appointments (id, lead_id, service_id, starts_at, ends_at, customer_name, email, manage_token_hash, status)
values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000e1',
        now() + interval '3 days', now() + interval '3 days 2 hours', 'Walk-in Booking', 'walkin@example.com', 'h5', 'confirmed');
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a3'), 'won', 'direct booking → won');
update public.appointments set status = 'cancelled', cancelled_at = now(), cancelled_by = 'customer' where id = '00000000-0000-4000-8000-0000000000c3';
select pg_temp.expect(pg_temp.lead_status('00000000-0000-4000-8000-0000000000a3'), 'lost', 'direct booking cancelled → lost');
select pg_temp.expect((select lost_reason from public.leads where id = '00000000-0000-4000-8000-0000000000a3'), 'Booking cancelled', 'cancellation reason recorded');

-- 11. Every automatic change is on the lead's timeline.
select pg_temp.expect((select count(*)::text from public.activity_notes where lead_id = '00000000-0000-4000-8000-0000000000a1' and meta->>'automatic' = 'true'),
  '3', 'automatic changes logged (qualified, proposal, won)');

rollback;
