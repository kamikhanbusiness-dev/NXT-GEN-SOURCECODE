-- ============================================================================
-- 0001 Foundation: extensions, app schema, request-context helpers, generic
-- triggers (touch/version, audit, content revision), roles, admin users, audit log.
-- ============================================================================

create schema if not exists extensions;
create extension if not exists citext with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists app;
comment on schema app is 'Internal helpers: request context, triggers, counters. Not exposed through PostgREST.';

-- ---------------------------------------------------------------------------
-- API login role. Production: `alter role nxtgen_api login password '…'` out of band.
-- It owns nothing, cannot bypass RLS and only reaches anon/authenticated via SET ROLE.
-- ---------------------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'nxtgen_api') then
    create role nxtgen_api nologin noinherit nobypassrls;
  end if;
end $$;
grant anon, authenticated to nxtgen_api;
alter role nxtgen_api set search_path = public, app, extensions;
alter role nxtgen_api set statement_timeout = '15s';
alter role nxtgen_api set idle_in_transaction_session_timeout = '30s';

grant usage on schema app, extensions to anon, authenticated, nxtgen_api;

-- ---------------------------------------------------------------------------
-- Request context. The API sets `request.jwt.claims` (same GUC Supabase/PostgREST
-- uses) and `app.request_id` with SET LOCAL at the start of every transaction.
-- ---------------------------------------------------------------------------
create or replace function app.jwt_claims() returns jsonb
language sql stable parallel safe as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;

create or replace function app.current_user_id() returns uuid
language sql stable parallel safe as $$
  select nullif(app.jwt_claims() ->> 'sub', '')::uuid
$$;

create or replace function app.request_id() returns text
language sql stable parallel safe as $$
  select nullif(current_setting('app.request_id', true), '')
$$;

-- ---------------------------------------------------------------------------
-- Roles (RBAC). Rank-based: a higher rank includes every lower permission.
-- ---------------------------------------------------------------------------
create table public.roles (
  key         text primary key check (key ~ '^[a-z_]+$'),
  name        text not null,
  rank        smallint not null unique check (rank between 0 and 100),
  description text not null default ''
);

insert into public.roles (key, name, rank, description) values
  ('viewer',      'Viewer',      10,  'Read-only access to every module'),
  ('editor',      'Editor',      20,  'Edit content: landing, services, FAQs, testimonials, reviews, leads, quotations'),
  ('admin',       'Admin',       30,  'Everything an editor can do, plus pricing, forms, bookings config, forced deactivation'),
  ('super_admin', 'Super admin', 40,  'Everything, plus user and role management');

create table public.admin_users (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         extensions.citext not null unique,
  full_name     text not null check (length(full_name) between 1 and 120),
  avatar_url    text,
  role_key      text not null references public.roles (key) default 'viewer',
  is_active     boolean not null default true,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.admin_users (id),
  updated_by    uuid references public.admin_users (id),
  deleted_at    timestamptz,
  version       integer not null default 1
);
create index admin_users_role_idx on public.admin_users (role_key) where deleted_at is null;

create or replace function app.current_role_rank() returns smallint
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select r.rank
    from public.admin_users u
    join public.roles r on r.key = u.role_key
   where u.id = app.current_user_id()
     and u.is_active
     and u.deleted_at is null
$$;

create or replace function app.has_role(min_role text) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select coalesce(app.current_role_rank() >= (select rank from public.roles where key = min_role), false)
$$;

revoke all on function app.current_role_rank(), app.has_role(text) from public;
grant execute on function app.current_role_rank(), app.has_role(text) to authenticated, nxtgen_api;

-- ---------------------------------------------------------------------------
-- Generic row triggers
-- ---------------------------------------------------------------------------

-- Stamps created_by/updated_by from the JWT on insert (only if the table has them).
create or replace function app.stamp_insert() returns trigger
language plpgsql as $$
declare
  actor uuid := app.current_user_id();
begin
  if actor is not null then
    new := jsonb_populate_record(new, jsonb_build_object('created_by', actor, 'updated_by', actor));
  end if;
  return new;
end $$;

-- Bumps version (optimistic locking), updated_at and updated_by on every update.
create or replace function app.touch_row() returns trigger
language plpgsql as $$
declare
  actor uuid := app.current_user_id();
  patch jsonb := jsonb_build_object('updated_at', now(), 'version', old.version + 1);
begin
  if actor is not null then
    patch := patch || jsonb_build_object('updated_by', actor);
  end if;
  new := jsonb_populate_record(new, patch);
  return new;
end $$;

-- Attaches both triggers to a table in one call.
create or replace function app.install_row_triggers(tbl regclass) returns void
language plpgsql as $$
begin
  execute format('create trigger stamp_insert before insert on %s for each row execute function app.stamp_insert()', tbl);
  execute format('create trigger touch_row before update on %s for each row execute function app.touch_row()', tbl);
end $$;

select app.install_row_triggers('public.admin_users');

-- ---------------------------------------------------------------------------
-- Audit log (append-only). Written by trigger, so no code path can skip it.
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id             bigint generated always as identity primary key,
  occurred_at    timestamptz not null default now(),
  actor_id       uuid,
  actor_email    text,
  action         text not null check (action in ('insert', 'update', 'delete', 'soft_delete', 'restore', 'publish')),
  table_name     text not null,
  record_id      text not null,
  old_data       jsonb,
  new_data       jsonb,
  changed_fields text[] not null default '{}',
  request_id     text
);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id, occurred_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, occurred_at desc);
create index audit_logs_time_idx on public.audit_logs (occurred_at desc, id desc);

-- TG_ARGV[0] = 'admin_only' → skip rows written without an admin actor (public submissions).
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
      if k not in ('updated_at', 'version') and (o -> k) is distinct from (n -> k) then
        diff := diff || k;
      end if;
    end loop;
    if array_length(diff, 1) is null then return null; end if;   -- no-op update
    if (o ->> 'deleted_at') is null and (n ->> 'deleted_at') is not null then act := 'soft_delete';
    elsif (o ->> 'deleted_at') is not null and (n ->> 'deleted_at') is null then act := 'restore';
    elsif n ? 'published_at' and (o -> 'published_at') is distinct from (n -> 'published_at') then act := 'publish';
    end if;
  end if;

  insert into public.audit_logs (actor_id, actor_email, action, table_name, record_id, old_data, new_data, changed_fields, request_id)
  values (
    actor,
    app.jwt_claims() ->> 'email',
    act,
    tg_table_name,
    coalesce(n ->> 'id', o ->> 'id', n ->> 'service_id' || ':' || (n ->> 'area_id'), o ->> 'service_id' || ':' || (o ->> 'area_id')),
    o, n, diff,
    app.request_id()
  );
  return null;
end $$;

create or replace function app.install_audit(tbl regclass, mode text default 'all') returns void
language plpgsql as $$
begin
  execute format(
    'create trigger audit_row after insert or update or delete on %s for each row execute function app.audit_row(%L)',
    tbl, mode);
end $$;

select app.install_audit('public.admin_users');
select app.install_audit('public.roles');

-- ---------------------------------------------------------------------------
-- Content revision: one counter bumped by any change to public content.
-- Public ETags and the API cache key off it (cheap 304s, cross-replica invalidation).
-- ---------------------------------------------------------------------------
create table app.content_revision (
  id         smallint primary key default 1 check (id = 1),
  revision   bigint not null default 1,
  updated_at timestamptz not null default now()
);
insert into app.content_revision default values;
grant select on app.content_revision to anon, authenticated, nxtgen_api;

create or replace function app.bump_content_revision() returns trigger
language plpgsql security definer
set search_path = pg_catalog, app
as $$
begin
  update app.content_revision set revision = revision + 1, updated_at = now() where id = 1;
  return null;
end $$;

create or replace function app.install_content_revision(tbl regclass) returns void
language plpgsql as $$
begin
  execute format(
    'create trigger bump_content_revision after insert or update or delete or truncate on %s for each statement execute function app.bump_content_revision()',
    tbl);
end $$;
