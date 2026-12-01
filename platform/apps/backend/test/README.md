# E2E tests

Boot the real Nest app against a real Postgres with migrations + seed applied, connected as
the least-privilege `nxtgen_api` role (so RLS and grants are exercised too).

```bash
docker compose --profile standalone up -d db      # from platform/
MIGRATION_DATABASE_URL=postgres://postgres:postgres@localhost:54322/postgres pnpm db:migrate --seed
DATABASE_URL=postgres://nxtgen_api:nxtgen_api_local@localhost:54322/postgres pnpm test:e2e
```

Tests create their own admin users and mint HS256 tokens with `SUPABASE_JWT_SECRET`.
