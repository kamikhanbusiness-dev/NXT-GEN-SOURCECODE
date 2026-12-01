-- ============================================================================
-- 0005 Row Level Security and least-privilege grants.
--
-- Three database principals touch these tables:
--   anon           public landing-page reads (API does SET LOCAL ROLE anon). Published rows only,
--                  and only non-sensitive columns (column-level grants).
--   authenticated  admin requests (API does SET LOCAL ROLE authenticated + JWT claims). Rank-based
--                  policies via app.has_role(). Same rules apply if anyone calls PostgREST directly.
--   nxtgen_api     the API itself for public submissions and background jobs. Narrow table/column
--                  grants, no DELETE anywhere, NOBYPASSRLS.
-- ============================================================================

-- Start from zero: Supabase grants anon/authenticated broad default privileges on public.*
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere. Not FORCEd: the owner (migration role) must still reach
-- internal tables from SECURITY DEFINER triggers (audit, price history, revision).
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- authenticated (admins): read = viewer; write = per-table minimum role; hard delete = admin.
-- ---------------------------------------------------------------------------
create or replace function app.install_admin_policies(tbl text, write_role text, allow_delete boolean default true) returns void
language plpgsql as $$
begin
  execute format('create policy admin_select on public.%I for select to authenticated using (app.has_role(''viewer''))', tbl);
  execute format('create policy admin_insert on public.%I for insert to authenticated with check (app.has_role(%L))', tbl, write_role);
  execute format('create policy admin_update on public.%I for update to authenticated using (app.has_role(%L)) with check (app.has_role(%L))', tbl, write_role, write_role);
  if allow_delete then
    execute format('create policy admin_delete on public.%I for delete to authenticated using (app.has_role(''admin''))', tbl);
  end if;
  execute format('grant select, insert, update%s on public.%I to authenticated', case when allow_delete then ', delete' else '' end, tbl);
end $$;

select app.install_admin_policies('landing_pages', 'editor');
select app.install_admin_policies('landing_sections', 'editor');
select app.install_admin_policies('service_categories', 'editor');
select app.install_admin_policies('services', 'editor');
select app.install_admin_policies('service_pricing', 'admin');
select app.install_admin_policies('service_discounts', 'admin');
select app.install_admin_policies('service_areas', 'editor');
select app.install_admin_policies('service_area_coverage', 'editor');
select app.install_admin_policies('testimonials', 'editor');
select app.install_admin_policies('reviews', 'editor');
select app.install_admin_policies('faq_categories', 'editor');
select app.install_admin_policies('faqs', 'editor');
select app.install_admin_policies('statistics', 'editor');
select app.install_admin_policies('quotation_forms', 'admin');
select app.install_admin_policies('quotation_form_fields', 'admin');
select app.install_admin_policies('quotation_form_versions', 'admin', false);
select app.install_admin_policies('leads', 'editor');
select app.install_admin_policies('quotations', 'editor');
select app.install_admin_policies('quotation_items', 'editor');
select app.install_admin_policies('availability_slots', 'admin');
select app.install_admin_policies('appointments', 'editor');

-- Activity notes: anyone ≥ editor adds notes as themselves; only admins remove them.
create policy admin_select on public.activity_notes for select to authenticated using (app.has_role('viewer'));
create policy admin_insert on public.activity_notes for insert to authenticated
  with check (app.has_role('editor') and author_id = app.current_user_id());
create policy admin_delete on public.activity_notes for delete to authenticated using (app.has_role('admin'));
grant select, insert, delete on public.activity_notes to authenticated;

-- Users and roles: everyone sees the team (assignment pickers); super_admin manages.
create policy self_or_viewer_select on public.admin_users for select to authenticated
  using (id = app.current_user_id() or app.has_role('viewer'));
create policy super_admin_insert on public.admin_users for insert to authenticated with check (app.has_role('super_admin'));
create policy super_admin_update on public.admin_users for update to authenticated
  using (app.has_role('super_admin')) with check (app.has_role('super_admin'));
-- Let a user stamp their own last_login_at / profile (column grant limits what they can change).
create policy self_update on public.admin_users for update to authenticated
  using (id = app.current_user_id()) with check (id = app.current_user_id());
grant select, insert, update on public.admin_users to authenticated;

create policy roles_select on public.roles for select to authenticated using (true);
grant select on public.roles to authenticated;

-- Read-only histories
create policy admin_select on public.audit_logs for select to authenticated using (app.has_role('admin'));
grant select on public.audit_logs to authenticated;
create policy admin_select on public.service_price_history for select to authenticated using (app.has_role('viewer'));
grant select on public.service_price_history to authenticated;
create policy admin_select on public.outbox_events for select to authenticated using (app.has_role('admin'));
-- Admin use cases emit notifications in the same transaction (transactional outbox).
create policy admin_insert on public.outbox_events for insert to authenticated with check (app.has_role('editor'));
grant select, insert on public.outbox_events to authenticated;

grant usage on all sequences in schema public to authenticated;
grant select on public.review_stats to authenticated;

-- ---------------------------------------------------------------------------
-- anon (public landing page): published, visible, non-deleted rows only.
-- ---------------------------------------------------------------------------
create policy public_read on public.landing_pages for select to anon
  using (status = 'published' and deleted_at is null);
create policy public_read on public.landing_sections for select to anon
  using (published is not null and is_visible and deleted_at is null
         and exists (select 1 from public.landing_pages p where p.id = page_id and p.status = 'published' and p.deleted_at is null));
create policy public_read on public.service_categories for select to anon using (is_active and deleted_at is null);
create policy public_read on public.services for select to anon using (status = 'active' and deleted_at is null);
create policy public_read on public.service_pricing for select to anon
  using (is_active and deleted_at is null and (effective_to is null or effective_to > now())
         and exists (select 1 from public.services s where s.id = service_id and s.status = 'active' and s.deleted_at is null));
create policy public_read on public.service_discounts for select to anon
  using (is_active and deleted_at is null and code is null and valid_from <= now() and (valid_to is null or valid_to > now()));
create policy public_read on public.service_areas for select to anon using (is_active and deleted_at is null);
create policy public_read on public.service_area_coverage for select to anon using (is_enabled);
create policy public_read on public.testimonials for select to anon using (is_published and deleted_at is null);
create policy public_read on public.reviews for select to anon using (status = 'approved' and not is_spam and deleted_at is null);
create policy public_read on public.faq_categories for select to anon using (is_published and deleted_at is null);
create policy public_read on public.faqs for select to anon using (status = 'published' and deleted_at is null);
create policy public_read on public.statistics for select to anon using (is_visible and deleted_at is null);
create policy public_read on public.quotation_forms for select to anon using (is_active and deleted_at is null);
create policy public_read on public.quotation_form_versions for select to anon
  using (exists (select 1 from public.quotation_forms f where f.id = form_id and f.is_active and f.deleted_at is null));
create policy public_read on public.availability_slots for select to anon
  using (deleted_at is null and not is_blocked and booked_count < capacity and starts_at > now());

grant select on public.landing_pages, public.landing_sections, public.service_categories, public.services,
                 public.service_pricing, public.service_discounts, public.service_areas, public.service_area_coverage,
                 public.testimonials, public.faq_categories, public.faqs, public.statistics,
                 public.quotation_forms, public.quotation_form_versions to anon;
-- Column-level: never expose emails, IP hashes, moderation data or slot internals.
grant select (id, service_id, author_name, author_location, rating, title, body, source, external_url,
              status, is_spam, deleted_at, submitted_at) on public.reviews to anon;
grant select (id, resource_key, service_id, starts_at, ends_at, timezone, capacity, booked_count, is_blocked, deleted_at)
  on public.availability_slots to anon;
grant select on public.review_stats to anon;

-- ---------------------------------------------------------------------------
-- nxtgen_api (public submissions, background jobs). No DELETE, narrow columns.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  -- read access needed for pricing, validation, dedupe, statistics
  foreach t in array array['services', 'service_pricing', 'service_discounts', 'service_areas', 'service_area_coverage',
                           'quotation_forms', 'quotation_form_versions', 'quotation_form_fields', 'leads', 'quotations',
                           'quotation_items', 'appointments', 'availability_slots', 'reviews', 'statistics',
                           'activity_notes', 'outbox_events', 'admin_users'] loop
    execute format('create policy api_select on public.%I for select to nxtgen_api using (true)', t);
    execute format('grant select on public.%I to nxtgen_api', t);
  end loop;
  foreach t in array array['leads', 'quotations', 'quotation_items', 'appointments', 'reviews', 'activity_notes', 'outbox_events'] loop
    execute format('create policy api_insert on public.%I for insert to nxtgen_api with check (true)', t);
    execute format('grant insert on public.%I to nxtgen_api', t);
  end loop;
  foreach t in array array['leads', 'quotations', 'appointments', 'availability_slots', 'outbox_events'] loop
    execute format('create policy api_update on public.%I for update to nxtgen_api using (true) with check (true)', t);
  end loop;
end $$;

-- Column-scoped updates for the API role
grant update (status, submission_count, last_submitted_at, attribution, message, score, updated_at, version,
              converted_quotation_id, converted_appointment_id, duplicate_of_id)
  on public.leads to nxtgen_api;
grant update (status, updated_at, version) on public.quotations to nxtgen_api;          -- nightly expiry
grant update (status, starts_at, ends_at, slot_id, cancelled_at, cancelled_by, cancellation_reason,
              reminder_sent_at, notes, updated_at, version)
  on public.appointments to nxtgen_api;                                                  -- self-service cancel/reschedule
grant update (booked_count, updated_at, version) on public.availability_slots to nxtgen_api;
grant update (status, attempts, available_at, locked_until, last_error, processed_at) on public.outbox_events to nxtgen_api;
grant select on public.review_stats, public.roles to nxtgen_api;
grant usage on all sequences in schema public to nxtgen_api;

-- Append-only audit log: nobody (not even admins) may change history.
revoke update, delete, truncate on public.audit_logs from public, anon, authenticated, nxtgen_api;
