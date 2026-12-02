# Engineering conventions

These rules keep the codebase predictable as it grows. CI enforces the mechanical ones:
`pnpm check` = format check → lint (0 warnings) → typecheck → tests.

## 1. Backend (`apps/backend/src`): Clean Architecture

```
domain/           Business rules. No framework, no I/O. One folder per business concept.
  <feature>/        <entity>.ts (types + rules), <entity>.repository.ts (interface), *.spec.ts
  shared/           DomainError, repository types + DI tokens, test helpers
application/      Use cases. Orchestrate domain + ports. No SQL, no HTTP.
  <feature>/        <feature>.dto.ts (request + response DTOs), <name>.use-cases.ts, <name>.query.ts
  ports/            One interface per external capability: <name>.port.ts, plus port.tokens.ts
  shared/           Cross-feature helpers (optimistic lock, current actor, slugify)
infrastructure/   Adapters that implement ports (DB, auth, storage, email, cache, jobs).
  persistence/      database/ (connection, generated db.types.ts), repositories/kysely-<name>.repository.ts
  <capability>/     <technology>.<role>.ts  e.g. cache/redis.cache.ts, notifications/resend.notifier.ts
presentation/     HTTP only.
  controllers/      admin/<feature>.controller.ts (/admin/v1), public/public-<area>.controller.ts (/public/v1)
  http/             guards/, interceptors/, filters/, middleware/, pipes/, decorators/
modules/          NestJS composition: core.module.ts (global: binds every port to its adapter) + one module per feature
shared/           Framework-level utilities: config (env schema), request context, errors, pagination
```

**Dependency rule** (inward only): `presentation → application → domain ← infrastructure`.

- `domain/` imports nothing outside `domain/` and `@nxtgen/shared-types`.
- `application/` depends on **interfaces** (`domain/**/*.repository.ts`, `application/ports/*.port.ts`), injected by token, never on `infrastructure/`.
- Only `modules/core.module.ts` knows which adapter implements which port.

**Files**

- One exported class per file. Small related types travel with their main type.
- kebab-case file names with a role suffix: `.use-cases.ts`, `.query.ts`, `.dto.ts`, `.repository.ts`, `.port.ts`,
  `.controller.ts`, `.module.ts`, `.guard.ts`, `.interceptor.ts`, `.filter.ts`, `.spec.ts`.
- DTOs live in `*.dto.ts` files: the Swagger plugin only introspects that suffix.
- Unit tests sit next to the code (`*.spec.ts`). E2E tests live in `apps/backend/test/` and run against the built app.

**Rules of thumb**

- Business rules (pricing, state machines, policies) go in `domain/` with a spec. If a use case has an `if` about the business, it probably belongs in the domain.
- Every write that edits an existing row takes `version` (optimistic locking) and goes through `unwrap()`.
- Invariants that must hold under concurrency go in the database (constraints/triggers), with a mapping in `api-exception.filter.ts`.
- Never `selectAll()` in code paths that run as `anon` (column-level grants).
- `any` is allowed only with an `eslint-disable-next-line … -- reason` comment (dynamic tables, config-driven rows).

## 2. Admin portal (`apps/admin-portal/src`)

```
app/              Router, layout (AppShell, Sidebar, Breadcrumbs)
components/
  ui/               shadcn/ui primitives: one component per kebab-case file (button.tsx, dialog.tsx …)
  common/           App-wide building blocks: PageHeader, EmptyState, ErrorState, StatusBadge, ConfirmDialog, FormRow
  data-table/       DataTable, FilterSelect, useTableState (URL-synced state)
  resource/         Config-driven list page + schema-driven form used by the simpler modules
features/<module>/  Pages (PascalCase.tsx), api.ts (TanStack Query hooks), sub-folders for complex parts
lib/              API client, auth, theme, utils
```

- Components are PascalCase files, except `components/ui/` (kebab-case, as the shadcn CLI generates).
- Hooks start with `use`. Each feature's server state lives in its `api.ts` (query keys + hooks).
- Data access only through `lib/api.ts` (typed from the OpenAPI contract). Never `fetch` an endpoint directly.
- Forms: React Hook Form + Zod, server field errors mapped with `applyServerErrors`.

## 3. Shared packages

- `packages/shared-types`: framework-free types and pure functions used by **both** server and browser (form validator).
- `apps/landing-page-contract`: generated. Don't edit `openapi.json` or `schema.d.ts` by hand; run `pnpm contract:generate`. The website and admin portal import it as a workspace package.
- `apps/website`: Next.js; keeps its own ESLint config (eslint-config-next) and style, and is excluded from Prettier.

## 4. Database

- Schema changes = a new file in `supabase/migrations/` (timestamped, never edit an applied one), then `pnpm --filter @nxtgen/backend db:types`.
- Every new table: RLS enabled + policies, `version` + timestamps + `created_by/updated_by`, `app.install_row_triggers`, `app.install_audit`, and `app.install_content_revision` if the public site shows it.

## 5. Adding a feature (checklist)

1. Migration (table, constraints, RLS, triggers) → `db:types`
2. `domain/<feature>/`: types, rules, repository interface, spec
3. `infrastructure/persistence/repositories/kysely-<feature>.repository.ts` + bind it in `modules/core.module.ts`
4. `application/<feature>/`: DTOs + use cases
5. `presentation/controllers/…` + `modules/<feature>.module.ts`, imported in `app.module.ts`
6. `pnpm contract:generate && pnpm contract:sync`
7. Portal page in `features/<feature>/`, route in `app/router.tsx`, nav item in `app/layout/Sidebar.tsx`
8. `pnpm check` and the e2e suite
