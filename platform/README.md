# NXTGEN Platform

Admin portal + API that own all NXTGEN landing-page content. The landing page consumes the API through a typed client.

| Package                      | What                                               | Stack                                                                         |
| ---------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `apps/backend`               | REST API, business rules, jobs                     | NestJS 12 (Clean Architecture), Kysely, Supabase Postgres + Auth              |
| `apps/admin-portal`          | Admin UI                                           | React 19, Vite 8, shadcn/ui-style components, TanStack Query/Table, RHF + Zod |
| `apps/landing-page-contract` | OpenAPI spec + generated types + typed client      | openapi-typescript, openapi-fetch                                             |
| `packages/shared-types`      | Enums, error envelope, **form schema + validator** | Plain TS (runs in browser and Node)                                           |
| `supabase/`                  | Migrations, seed, CLI config                       | SQL (RLS, triggers, constraints)                                              |

Docs: [Architecture](docs/ARCHITECTURE.md) · [Business rules](docs/BUSINESS-RULES.md) · [Conventions](docs/CONVENTIONS.md) · [ADR-001](docs/adr/ADR-001-platform-architecture.md)

## Prerequisites

Node ≥ 22.12, pnpm 10 (`corepack enable`), Docker.

## Quick start (Supabase CLI: DB + Auth)

```bash
cd platform
pnpm install
pnpm --filter @nxtgen/shared-types build && pnpm --filter @nxtgen/landing-page-contract build

npx supabase start                         # Postgres :54322, Auth :54321, Studio :54323
# Migrations + seed are applied by `supabase start`. Give the API role a password:
psql postgres://postgres:postgres@localhost:54322/postgres -c "alter role nxtgen_api login password 'nxtgen_api_local'"

cp apps/backend/.env.example apps/backend/.env            # defaults match the CLI
cp apps/admin-portal/.env.example apps/admin-portal/.env  # set VITE_SUPABASE_ANON_KEY from `supabase status`

pnpm dev:backend        # http://localhost:4000  (Swagger: /docs)
pnpm dev:admin          # http://localhost:5173
```

**First super admin.** Create the user in Studio (Authentication → Add user), then:

```sql
insert into admin_users (id, email, full_name, role_key)
select id, email, 'Your Name', 'super_admin' from auth.users where email = 'you@example.com';
```

After that, invite teammates from the portal (needs `SUPABASE_SERVICE_ROLE_KEY` in the API env).

## Standalone mode (no Supabase: CI, API-only work)

```bash
docker compose --profile standalone up -d db
MIGRATION_DATABASE_URL=postgres://postgres:postgres@localhost:54322/postgres pnpm db:migrate --seed
# Mint a local admin token (HS256, dev only):
SUPABASE_JWT_SECRET=… node apps/backend/scripts/dev-token.mjs <admin-user-uuid>
```

## Commands

|                                          |                                                                            |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm typecheck` / `pnpm test`           | All packages                                                               |
| `pnpm --filter @nxtgen/backend test:e2e` | Builds the API and runs black-box flows against `DATABASE_URL`             |
| `pnpm db:migrate`                        | Applies `supabase/migrations` (same bookkeeping table as the Supabase CLI) |
| `pnpm --filter @nxtgen/backend db:types` | Regenerates Kysely types from the live schema                              |
| `pnpm contract:generate`                 | Regenerates `openapi.json` + client types (CI fails if not committed)      |

## Landing page integration (`nxt-gen/`)

`nxt-gen` deploys on its own (Render, see `render.yaml`), so it doesn't depend on the workspace. `pnpm contract:sync` builds a **self-contained**
client (no runtime deps) and vendors it to `nxt-gen/src/lib/nxtgen-api/`. CI fails if that copy is stale.

- `nxt-gen/src/lib/cms.ts`: `getServices()`, `getFaqs()`, `getTestimonials()` as Next 16 `'use cache'` functions tagged `nxtgen`.
  With `NXTGEN_API_URL` set they read the API. Unset or unreachable, they return the existing static content, so the site never breaks.
- Freshness: `cacheLife('minutes')`, plus instant refresh. The API watches `app.content_revision` (bumped by DB triggers on
  every content table) and POSTs `LANDING_REVALIDATE_WEBHOOK` → `nxt-gen /api/revalidate` (shared secret `NXTGEN_REVALIDATE_SECRET`).
- Still static in `nxt-gen` (next migration steps): header/footer nav (client component), areas, site config, quote wizard.

```ts
import { createLandingClient, validateSubmission } from '@/lib/nxtgen-api/nxtgen-api';
const api = createLandingClient({ baseUrl: process.env.NXTGEN_API_URL! });
const form = await api.form('quote');
const photo = await api.uploadFile('quote', {
  versionId: form.versionId,
  fieldKey: 'photos',
  file,
  fileName: file.name,
});
const check = validateSubmission(form.schema, { ...answers, photos: [photo] }); // same rules as the server
if (check.valid) await api.submitForm('quote', { versionId: form.versionId, answers: check.values, startedAt });
```

## File uploads

Customer files go **browser → Supabase Storage** through a short-lived signed URL. The API never proxies bytes.
`POST /public/v1/forms/{key}/uploads` checks type and size against the published field, then issues a path the API controls.
On submit, the API re-checks that the object exists and its _real_ size and type (the client can't lie in the answer).
Admins open attachments through 2-minute signed links. Buckets are created by migration 0006 (`quotation-uploads` private,
`public-media` public). Requires `SUPABASE_SERVICE_ROLE_KEY` in the API env.

## Security checklist (production)

- API connects as `nxtgen_api` (strong password, `DATABASE_SSL=true`). Never the service role or `postgres`.
- `SUPABASE_JWT_SECRET` unset (asymmetric JWKS only). `IP_HASH_SALT`, `RESEND_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` live in the secret manager.
- `CORS_ADMIN_ORIGINS` / `CORS_PUBLIC_ORIGINS` exact origins. `SWAGGER_ENABLED=false` (or protect `/docs`).
- `REDIS_URL` set when running more than one replica (shared rate limits and cache).
- Supabase Auth: sign-up disabled, MFA recommended for super admins.
