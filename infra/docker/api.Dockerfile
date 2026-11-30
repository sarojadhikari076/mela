# The API image. One image runs everything, so what was tested is what runs:
#   HTTP (default)  node dist/main-http.js
#   Worker          node dist/main-worker.js
#   Migrations      prisma migrate deploy, from /repo/packages/db
#
# CI builds it once for each commit on main and publishes it as ghcr.io/sarojadhikari076/mela-api,
# tagged with the commit; a release deploys that image by its digest (decision 1145). Locally,
# from the repository root:
#   docker build -f infra/docker/api.Dockerfile -t mela-api .

FROM node:24.22.2-alpine AS base
ENV CI=true COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

# Reduces the repository to the API and the packages it uses. Keep the version in step with the
# catalog in pnpm-workspace.yaml.
FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @mela/api --docker --out-dir /pruned

# Installing from the manifests first keeps the dependency layer cached across source changes.
FROM base AS built
COPY --from=pruned /pruned/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruned /pruned/full/ .
RUN pnpm turbo run build --filter=@mela/api

# Reinstalls production dependencies only. `turbo prune` keeps `@mela/config` here because the API
# lists it to lint with, so whatever that package calls a `dependency` lands in this image too —
# which is why its ESLint plugins are devDependencies (decision 380). A `--filter` cannot help:
# pnpm materialises the pruned lockfile's packages into `.pnpm` whether a selected project links
# them or not, so the manifest is the only place to fix it.
RUN rm -rf .turbo node_modules apps/*/node_modules packages/*/node_modules \
  && pnpm install --frozen-lockfile --prod

# What runs, and nothing else. The stage above holds the whole pruned repository, with every
# package's sources, specs, test fixtures and build caches; none of it is read at run time, so
# none of it is copied. Each package brings its manifest, its built output and its own installed
# dependencies (a workspace package is a symlink into `packages/`, so it has to be here for the
# link to resolve). `@mela/db` also brings the Prisma schema, its migrations and its config,
# because `runbooks/first-deployment.md` runs `prisma migrate deploy` from this image.
#
# Gathered into `/slim` here, by name, because a `COPY` of a directory a package doesn't have (the
# pricing package installs nothing) fails the build. `cp -a` keeps pnpm's relative symlinks.
FROM built AS slim
RUN set -eu; \
  mkdir /slim; \
  cp -a package.json pnpm-workspace.yaml node_modules /slim/; \
  for package in apps/api packages/contracts packages/pricing packages/i18n packages/emails packages/db; do \
    mkdir -p "/slim/$package"; \
    for entry in package.json dist node_modules prisma prisma.config.ts; do \
      if [ -e "$package/$entry" ]; then cp -a "$package/$entry" "/slim/$package/"; fi; \
    done; \
  done

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=slim --chown=node:node /slim/ ./

# The commit, which `/health/ready` and Sentry report. CI passes it; a local build says `dev`.
ARG RELEASE=dev
ENV RELEASE=$RELEASE
LABEL org.opencontainers.image.source="https://github.com/sarojadhikari076/mela" \
  org.opencontainers.image.revision=$RELEASE \
  org.opencontainers.image.description="Mela's API: the HTTP process, the worker and the migrations" \
  org.opencontainers.image.licenses="AGPL-3.0-only"
WORKDIR /repo/apps/api
USER node
EXPOSE 4000

# The HTTP process answers `/health/live` on `API_PORT`. The worker runs from this same image but
# listens on no port, so its service turns the check off (`--no-healthcheck`, or the host's own
# setting): an orchestrator that reads this one would otherwise mark a healthy worker down.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${API_PORT:-4000}/health/live" || exit 1
CMD ["node", "dist/main-http.js"]
