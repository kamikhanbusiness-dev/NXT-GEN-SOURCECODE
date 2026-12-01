-- Reproduces the parts of a Supabase database our migrations depend on, so the
-- schema can run on plain Postgres (CI e2e, `docker compose --profile standalone`).
-- NEVER run this against a real Supabase project: it already has all of this.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
end $$;

create schema if not exists extensions;
create schema if not exists auth;
create schema if not exists supabase_migrations;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);

-- Local login role for the API (password only for local/CI; production sets its own).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'nxtgen_api') then
    create role nxtgen_api login password 'nxtgen_api_local' noinherit nobypassrls;
  end if;
end $$;
