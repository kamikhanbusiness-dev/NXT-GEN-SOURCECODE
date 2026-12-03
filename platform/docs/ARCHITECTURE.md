# NXTGEN Platform: Architecture

Admin Portal + Backend API that own **all** landing-page business content.
The website (`apps/website`, Next.js) is a pure consumer of the public API.

```
                ┌──────────────────────────┐        ┌───────────────────────────┐
  Admins ──────▶│  apps/admin-portal       │        │  Website (apps/website)   │◀──── Visitors
  (browser)     │  Vite + React + shadcn   │        │  Next.js, server-rendered │
                └──────┬─────────┬─────────┘        └──────┬──────────▲─────────┘
       Supabase Auth   │         │ Bearer JWT              │ GET /public/v1/*   │ ETag / 304
   (email + password)  │         ▼ /admin/v1/*             ▼ POST submissions   │ SWR cache
                ┌──────▼──────────────────────────────────────────────────────┐
                │  apps/backend  (NestJS, stateless, N replicas)              │
                │  presentation → application → domain ← infrastructure       │
                │  JWT (JWKS) guard · RBAC guard · throttler · audit · outbox │
                └──────┬───────────────────────────┬──────────────────────────┘
                       │ pg (least-privilege role,  │ optional
                       │ RLS enforced per request)  ▼
                ┌──────▼─────────────────────┐  ┌────────┐   ┌────────────────┐
                │ Supabase Postgres          │  │ Redis  │   │ Email provider │
                │ RLS · triggers · audit_logs│  │ cache, │   │ (outbox worker)│
                │ outbox · content_revision  │  │ limits │   └────────────────┘
                └────────────────────────────┘  └────────┘
```

## 1. Monorepo layout

```
platform/
├── apps/
│   ├── backend/                NestJS API (Clean Architecture). Layer-by-layer map: docs/CONVENTIONS.md §1
│   │   ├── src/domain/           business rules + repository interfaces (framework-free, unit-tested)
│   │   ├── src/application/      use cases, DTOs, ports
│   │   ├── src/infrastructure/   adapters: persistence (Kysely), auth, storage, cache, messaging, notifications
│   │   ├── src/presentation/     controllers (admin/, public/) + HTTP pipeline (guards, interceptors, filters, pipes)
│   │   ├── src/modules/          NestJS feature modules; core.module.ts binds ports → adapters
│   │   └── test/                 black-box e2e against the built app + real Postgres
│   ├── website/                Next.js 16 public website (own docs in apps/website/docs)
│   ├── admin-portal/           Vite + React admin UI (components/ui, common, data-table, resource; features/<module>)
│   └── landing-page-contract/  generated OpenAPI spec + typed client (used by website + admin portal)
├── packages/shared-types/      enums, error envelope, form schema + validator shared by server and browser
├── supabase/                   migrations (RLS, triggers, constraints, storage), seed, CLI config
├── docker/ · docker-compose.yml  local stack (standalone Postgres shim, API, portal)
├── scripts/                    content snapshot + seed generators
└── docs/                       ARCHITECTURE, BUSINESS-RULES, CONVENTIONS, adr/
```

## 2. Request flow and security layers

| Layer      | Admin request `/admin/v1/*`                                                                                                                                                             | Public request `/public/v1/*`                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Edge       | CORS: admin origin only                                                                                                                                                                 | CORS: landing origin(s); throttler; honeypot + min-fill-time on submissions                                                      |
| AuthN      | `SupabaseJwtGuard` verifies the access token against the project JWKS (falls back to HS256 secret for local)                                                                            | none                                                                                                                             |
| AuthZ      | `RolesGuard` with `@Roles('editor')` (rank based: viewer < editor < admin < super_admin), role loaded from `admin_users`, never trusted from the token                                  | none                                                                                                                             |
| DB session | `DbSessionInterceptor` opens one transaction per request and runs `SET LOCAL ROLE authenticated` with `request.jwt.claims`, so **RLS policies apply to the API too** (defence in depth) | reads: `SET LOCAL ROLE anon` (only published rows visible). Writes: backend's own least-privilege role with insert-only policies |
| Audit      | Postgres trigger on every admin-managed table writes `audit_logs` (actor from claims, request id from `app.request_id`)                                                                 | submissions are not audited as admin actions; they create `activity_notes`                                                       |

The backend connects as `nxtgen_api`, a role that is **not** the table owner and has `NOBYPASSRLS`.
It can only `SET ROLE` to `anon` / `authenticated`. Migrations run as the owner (`postgres`).

## 3. Content delivery to the landing page

- Every content table has a statement trigger that bumps `app.content_revision`.
- Public GET responses carry `ETag: W/"r<revision>-<route-hash>"`, `Cache-Control: public, max-age=60, stale-while-revalidate=600`
  and `X-Content-Revision`. `If-None-Match` returns **304 without touching content tables** (one PK lookup).
- The backend keeps a read-through cache keyed by `route + revision` (memory by default, Redis when `REDIS_URL` is set),
  so an admin publish invalidates every replica's cache with no messaging.
- The landing page fetches with `next: { revalidate: 60, tags: [...] }`. Optionally the backend calls a
  `LANDING_REVALIDATE_WEBHOOK` after publish for instant updates.
- API is versioned in the path (`/public/v1`). Breaking changes become `/public/v2`, and v1 runs side by side until consumers move.

## 4. Draft → preview → publish

`landing_sections` and `landing_pages` hold `draft` and `published` JSON documents.
Admins edit the draft. `GET /admin/v1/landing/preview/:page` renders the draft through the same public DTO mappers.
The portal's live preview and the landing page `?preview=<signed token>` both use it.
`POST .../publish` copies draft → published, stamps `published_at/by`, bumps the revision.
Services, FAQs, testimonials, etc. use simpler `status`/`is_published` fields with the same preview endpoint.

## 5. Dynamic quotation form

- `quotation_form_fields` = the editable **working copy**.
- Publish → validates the definition (unique keys, conditional references point to earlier fields, select fields have options)
  → writes an immutable `quotation_form_versions` row (`schema` JSON with only `is_published` fields, `version_no` + 1)
  → sets `quotation_forms.current_version_id`.
- Landing page: `GET /public/v1/forms/:key` returns the current version (`versionId` included).
- Submission: `POST /public/v1/forms/:key/submissions` with `{ versionId, answers }`. Validated with the **same pure validator**
  (`packages/shared-types/src/forms/validate.ts`) used client-side. A stale `versionId` is accepted if that version
  was published within `FORM_VERSION_GRACE_HOURS` (tab left open), otherwise 409 `FORM_VERSION_STALE` with the new schema.
- Each quotation stores `form_version_id` + raw `answers`, so old submissions always render against the schema they were made with.
- The website's `/get-a-quote` renders the published `quote` form; each submission becomes a New quotation in Sales.

## 6. Pricing and Sales

Prices are integers in minor units (`amount_minor`, pence). Each tier has an effective period. Overlaps for the same
`(service, tier_code)` are rejected by a Postgres `EXCLUDE` constraint. Every change appends to `service_price_history`.
Quotations carry no price: the owner reviews each request, schedules a site visit (assigned to a Worker or to
themselves), and prices the job after the visit. Quotations, leads and scheduled visits, their roles and their
database rules are specified in [SALES-REVAMP-SPEC.md](SALES-REVAMP-SPEC.md).

## 7. Async work: transactional outbox

Use cases that must notify someone (new quotation or enquiry, visit assigned or rescheduled, visit done) insert into
`outbox_events` **in the same transaction**. `OutboxWorker` (in every replica) claims rows with
`FOR UPDATE SKIP LOCKED`, sends through the `Notifier` port (console / Resend adapter), retries with backoff, and dead-letters after 8 attempts.
No lost or duplicate-on-rollback notifications, and no extra infrastructure.

## 8. Scalability

- Stateless API (JWT auth, no sessions, outbox safe under concurrency, cache keyed by DB revision).
- Pagination everywhere: offset (`page`, `pageSize` ≤ 100) by default, keyset `cursor` on `quotations`, `leads`, `audit_logs`.
- Indexes back every filter/sort exposed by the API. See `supabase/migrations`.
- Throttler storage switches to Redis when `REDIS_URL` is set, so limits are shared across replicas.

## 9. Error envelope (all endpoints)

```json
{ "error": { "code": "VERSION_CONFLICT", "message": "…", "details": { "currentVersion": 4 }, "requestId": "…" } }
```

Codes live in `packages/shared-types/src/errors.ts`. The admin portal maps them to toasts or inline field errors.

## 10. Status (2026-11-27)

**Verified**

- Migrations apply cleanly on Postgres 17 (Supabase shim) and are idempotent. Seed mirrors the `nxt-gen` prototype content.
- RLS checked directly in SQL: `anon` sees only published rows and cannot read review emails. Editors cannot change prices. Unknown users see nothing. The audit log rejects UPDATE/DELETE. Form versions are immutable.
- Unit tests: domain (pricing/discounts, sales state rules, form versioning, dedupe, spam), shared validator and sales helpers, portal components. Sales database rules: `supabase/tests/sales_revamp.test.sql`.
- E2E against the **built** API as `nxtgen_api` (`apps/backend/test`): ETag/304, quote submission, mass-assignment rejection, RBAC, optimistic locking, in-use deactivation, price overlap, form publish validation, and the Sales flows (owner review, leads, visits, worker isolation, notifications).
- Manually exercised: dedupe across Gmail aliases, honeypot, time trap, rate limiting (429), stale-form grace period, scheduled price change + history, PDF, CSV, timezone display.
- Admin portal: strict typecheck + production build (route-level code splitting). `pnpm audit --prod`: no known vulnerabilities.

**Not yet done**

- Portal not exercised in a browser against real Supabase Auth (needs `supabase start` + an anon key).
- The website reads services, FAQs and testimonials from the API (static fallback). Header/footer nav, areas, site config are still static.
- Deploy job in CI is an outline (hosts not chosen).
