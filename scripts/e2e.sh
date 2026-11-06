#!/usr/bin/env bash
# Browser tests against production builds of every app, with files running side by side. Faster and
# steadier than a dev server, which compiles each page as it's first asked for. Needs Docker, and
# nothing else on ports 3000 to 3002 or 4000: stop `pnpm dev` first, or use `pnpm test:e2e:dev`.
#
# The run gets its own environment, from `.env.e2e`: a `ticketpulse_e2e` database dropped and
# recreated here, Redis database 1 and its own buckets. So a run always starts from the seed alone,
# nothing it writes reaches the database the owner is looking at, and nothing is left to clean up.
# `pnpm test:e2e:dev` is the exception: it drives a running `pnpm dev`, on the owner's own data.
set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f infra/compose.yaml)
E2E_DATABASE=ticketpulse_e2e
E2E_REDIS_DATABASE=1

for port in 3000 3001 3002 4000; do
  if lsof -iTCP:"$port" -sTCP:LISTEN -n -P >/dev/null 2>&1; then
    echo "Port $port is in use. Stop pnpm dev first, or run pnpm test:e2e:dev against it." >&2
    exit 1
  fi
done

pnpm services:up

# Every process below inherits these, and they beat the values in `.env`, because Node's env-file
# loading never overwrites a variable that is already set.
set -a
# shellcheck disable=SC1091 # committed, and checked in by this repository on purpose
. ./.env.e2e
set +a

# The first version of this script seeded the development database while reporting success, because
# Turborepo filters a task's environment to the variables it declares (decision 290). So prove it,
# rather than trusting it: the right database before, and rows in it afterwards.
case "$DATABASE_URL" in
  *"/$E2E_DATABASE") ;;
  *)
    echo "Refusing to run: DATABASE_URL does not point at $E2E_DATABASE. Check .env.e2e." >&2
    exit 1
    ;;
esac

psql_postgres() {
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U ticketpulse -d postgres -q "$@"
}

psql_e2e() {
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U ticketpulse -d "$E2E_DATABASE" -tAq "$@"
}

echo "Resetting the $E2E_DATABASE database and Redis database $E2E_REDIS_DATABASE"
# FORCE closes the pooler's cached connections, which would otherwise hold the old database open.
psql_postgres -c "DROP DATABASE IF EXISTS $E2E_DATABASE WITH (FORCE)"
psql_postgres -c "CREATE DATABASE $E2E_DATABASE"
"${COMPOSE[@]}" exec -T redis redis-cli -n "$E2E_REDIS_DATABASE" flushdb >/dev/null

pnpm db:deploy
pnpm db:seed

if [[ "$(psql_e2e -c 'SELECT count(*) FROM organization')" == 0 ]]; then
  echo "Refusing to run: the seed wrote nothing to $E2E_DATABASE, so it reached another one." >&2
  exit 1
fi

pnpm turbo run build --filter=@ticketpulse/api --filter=@ticketpulse/web \
  --filter=@ticketpulse/dashboard --filter=@ticketpulse/door

LOGS="$(mktemp -d)"
pids=()

stop() {
  kill "${pids[@]}" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap stop EXIT

(cd apps/api && exec node --env-file-if-exists=../../.env dist/main-http.js) >"$LOGS/api.log" 2>&1 &
pids+=($!)
(cd apps/api && exec node --env-file-if-exists=../../.env dist/main-worker.js) >"$LOGS/worker.log" 2>&1 &
pids+=($!)

for app in web dashboard door; do
  pnpm --filter "@ticketpulse/$app" start >"$LOGS/$app.log" 2>&1 &
  pids+=($!)
done

for url in http://localhost:4000/health/ready http://localhost:3000 http://localhost:3001/sign-in \
  http://localhost:3002; do
  for _ in $(seq 1 60); do
    curl -sf -o /dev/null "$url" && break
    sleep 1
  done
  curl -sf -o /dev/null "$url" || { echo "$url never came up. Logs are in $LOGS" >&2; exit 1; }
done

echo "Every app is up from its production build, on $E2E_DATABASE. Logs are in $LOGS"

export E2E_WORKERS="${E2E_WORKERS:-3}"
pnpm --filter @ticketpulse/dashboard test:e2e "$@"
pnpm --filter @ticketpulse/door test:e2e
