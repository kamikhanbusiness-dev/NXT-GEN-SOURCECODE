# NXTGEN Air Conditioning

Everything that runs lives in **[`platform/`](platform/)**, one pnpm monorepo:

| App | What | Stack |
|---|---|---|
| [`platform/apps/website`](platform/apps/website/) | Public website | Next.js 16, Tailwind v4 |
| [`platform/apps/admin-portal`](platform/apps/admin-portal/) | Admin UI | Vite, React 19 |
| [`platform/apps/backend`](platform/apps/backend/) | REST API | NestJS, Supabase Postgres + Auth |
| [`platform/apps/landing-page-contract`](platform/apps/landing-page-contract/) | Typed API client shared by the website and admin | OpenAPI |

Start here: [platform/README.md](platform/README.md). Hosting: website and admin hub on Vercel, API on Render ([`render.yaml`](render.yaml)), Supabase in London. Migration in progress: [runbook](platform/docs/HOSTING-MIGRATION-RUNBOOK.md). CI: [`.github/workflows/`](.github/workflows/).
`misc/` holds client documents and marketing material.
