# NXTGEN Air Conditioning

| Folder | What | Stack | Docs |
|---|---|---|---|
| [`nxt-gen/`](nxt-gen/) | Public website | Next.js 16, Tailwind v4 | [nxt-gen/docs](nxt-gen/docs/) |
| [`platform/`](platform/) | Admin portal, API, database and the typed API contract | NestJS, Supabase, Vite/React (pnpm monorepo) | [platform/README.md](platform/README.md) |
| [`.github/workflows/`](.github/workflows/) | CI for the platform | GitHub Actions | |
| `misc/` | Client documents and marketing material | | |

How they connect: the website reads its content from the platform API through a generated, vendored client
(`nxt-gen/src/lib/nxtgen-api/`, synced with `pnpm contract:sync` in `platform/`), and falls back to the static content in
`nxt-gen/src/content` when the API isn't configured. See [platform/docs/ARCHITECTURE.md](platform/docs/ARCHITECTURE.md).
