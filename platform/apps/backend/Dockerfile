# syntax=docker/dockerfile:1.7
# Build from the monorepo root:  docker build -f apps/backend/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/backend/package.json apps/backend/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile --filter @nxtgen/backend...
COPY packages/shared-types packages/shared-types
COPY apps/backend apps/backend
RUN pnpm --filter @nxtgen/shared-types build && pnpm --filter @nxtgen/backend build
RUN pnpm --filter @nxtgen/backend deploy --prod --legacy /out

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /out/node_modules ./node_modules
COPY --from=build --chown=app:app /repo/apps/backend/dist ./dist
COPY --from=build --chown=app:app /repo/apps/backend/package.json ./
USER app
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/main.js"]
