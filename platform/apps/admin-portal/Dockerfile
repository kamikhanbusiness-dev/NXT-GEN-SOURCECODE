# syntax=docker/dockerfile:1.7
# Static SPA served by nginx. Build from the monorepo root with build args for VITE_* values.
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
ARG VITE_API_URL VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY VITE_LANDING_URL
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/landing-page-contract/package.json apps/landing-page-contract/
COPY apps/admin-portal/package.json apps/admin-portal/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile --filter @nxtgen/admin-portal...
COPY packages/shared-types packages/shared-types
COPY apps/landing-page-contract apps/landing-page-contract
COPY apps/admin-portal apps/admin-portal
RUN pnpm --filter @nxtgen/shared-types build && pnpm --filter @nxtgen/landing-page-contract build && pnpm --filter @nxtgen/admin-portal build

FROM nginx:1.27-alpine
COPY apps/admin-portal/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/admin-portal/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /repo/apps/admin-portal/dist /usr/share/nginx/html
EXPOSE 80
