# The API image. One image runs everything, so what was tested is what runs:
#   HTTP (default)  node dist/main-http.js
#   Worker          node dist/main-worker.js
#   Migrations      prisma migrate deploy, from /repo/packages/db
#
# Build from the repository root:
#   docker build -f infra/docker/api.Dockerfile -t ticketpulse-api .

FROM node:24.22.2-alpine AS base
ENV CI=true COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

# Reduces the repository to the API and the packages it uses. Keep the version in step with the
# catalog in pnpm-workspace.yaml.
FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @ticketpulse/api --docker --out-dir /pruned

# Installing from the manifests first keeps the dependency layer cached across source changes.
FROM base AS built
COPY --from=pruned /pruned/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruned /pruned/full/ .
RUN pnpm turbo run build --filter=@ticketpulse/api
RUN rm -rf .turbo node_modules apps/*/node_modules packages/*/node_modules \
  && pnpm install --frozen-lockfile --prod

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=built --chown=node:node /repo /repo
WORKDIR /repo/apps/api
USER node
EXPOSE 4000
CMD ["node", "dist/main-http.js"]
