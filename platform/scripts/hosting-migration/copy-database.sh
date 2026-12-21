#!/usr/bin/env bash
# Copy all NXTGEN data from the old Supabase project (Sydney) into the new one (London).
# Runbook: platform/docs/HOSTING-MIGRATION-RUNBOOK.md, phase 2 (rehearsal) and phase 5 (final copy).
#
# Safe to run more than once: it WIPES the new project's data first, then reloads it from the old one.
# Never point NEW_DB_URL at the old project.
#
# Required env (connections through the Session pooler, port 5432). The user can be postgres.<ref> or a temporary
# login from the Management API (POST /v1/projects/<ref>/cli/login-role, user cli_login_postgres.<ref>, 5 min TTL):
# every connection runs `SET ROLE postgres` first, which both accept.
#   OLD_DB_URL   postgresql://postgres.<old-ref>:<pw>@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require
#   NEW_DB_URL   postgresql://postgres.<new-ref>:<pw>@aws-0-eu-west-2.pooler.supabase.com:5432/postgres?sslmode=require
#   OLD_REF      old project ref (kdcberzkriffizgkkhvb)
#   NEW_REF      new project ref
# Prerequisites: Docker running (pg_dump/psql 17 run in the postgres:17-alpine image, matching the server),
# and the new project already has every migration applied (`supabase db push`, runbook phase 2.2).
set -euo pipefail

: "${OLD_DB_URL:?set OLD_DB_URL}" "${NEW_DB_URL:?set NEW_DB_URL}" "${OLD_REF:?set OLD_REF}" "${NEW_REF:?set NEW_REF}"
if [[ "$OLD_REF" == "$NEW_REF" || "$NEW_DB_URL" == *"$OLD_REF"* ]]; then
  echo "NEW_DB_URL points at the old project. Refusing to wipe it." >&2
  exit 1
fi

PG_IMAGE=public.ecr.aws/docker/library/postgres:17-alpine # Docker Hub mirror (no pull rate limit)
WORK="$(mktemp -d "${TMPDIR:-/tmp}/nxtgen-db-copy.XXXXXX")"
chmod 700 "$WORK"
trap 'rm -rf "$WORK"' EXIT # the dump holds customer personal data: never leave it on disk

pg() { docker run --rm -i -e PGCONNECT_TIMEOUT=15 "$PG_IMAGE" "$@"; }

echo "1/5 Dumping app data from the old project (public, app, sales_archive)…"
pg pg_dump "$OLD_DB_URL" --role=postgres --data-only --no-owner --no-privileges \
  --schema=public --schema=app --schema=sales_archive >"$WORK/app.sql"

echo "2/5 Dumping sign-in accounts (auth.users, auth.identities)…"
pg pg_dump "$OLD_DB_URL" --role=postgres --data-only --no-owner --no-privileges \
  --table=auth.users --table=auth.identities >"$WORK/auth.sql"

# Photo links are stored as full URLs (https://<ref>.supabase.co/storage/v1/object/public/…).
# Point them at the new project. The files themselves are copied by copy-storage.mjs.
echo "3/5 Rewriting stored media URLs ${OLD_REF} → ${NEW_REF}…"
sed -i.bak "s/${OLD_REF}/${NEW_REF}/g" "$WORK/app.sql" && rm "$WORK/app.sql.bak"
echo "    occurrences left of the old ref: $(grep -c "$OLD_REF" "$WORK/app.sql" || true)"

echo "4/5 Wiping the new project's data…"
pg psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
set role postgres;
begin;
-- App tables first, in one TRUNCATE (content rows reference admin_users, which references auth.users).
-- Replica mode: no triggers (audit, content revision, sales guards), so the wipe and reload stay exact.
set local session_replication_role = replica;
do $$
declare t text;
begin
  select string_agg(format('%I.%I', schemaname, tablename), ', ') into t
  from pg_tables where schemaname in ('public', 'app', 'sales_archive');
  if t is not null then execute 'truncate table ' || t; end if;
end $$;
-- Back to normal mode so ON DELETE CASCADE removes Auth's own child rows (identities, sessions, tokens…).
set local session_replication_role = origin;
delete from auth.users;
commit;
SQL

echo "5/5 Loading data into the new project…"
{
  echo "set role postgres;"
  echo "begin;"
  echo "set local session_replication_role = replica;"
  cat "$WORK/auth.sql" "$WORK/app.sql"
  echo "commit;"
} | pg psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -q

echo
echo "Row counts, old → new:"
COUNT_SQL="set role postgres; select 'admin_users', count(*) from public.admin_users
 union all select 'auth.users', count(*) from auth.users
 union all select 'services', count(*) from public.services
 union all select 'projects', count(*) from public.projects
 union all select 'quotations', count(*) from public.quotations
 union all select 'leads', count(*) from public.leads
 union all select 'scheduled_visits', count(*) from public.scheduled_visits
 union all select 'media', count(*) from public.media
 union all select 'audit_logs', count(*) from public.audit_logs"
paste -d' ' \
  <(pg psql "$OLD_DB_URL" -q -At -F' ' -c "$COUNT_SQL") \
  <(pg psql "$NEW_DB_URL" -q -At -F' ' -c "$COUNT_SQL" | cut -d' ' -f2) |
  awk '{ flag = ($2 == $3) ? "" : "   <-- MISMATCH"; printf "  %-18s %6s → %-6s%s\n", $1, $2, $3, flag }'
echo
echo "Done. Next: copy the storage files (copy-storage.mjs)."
