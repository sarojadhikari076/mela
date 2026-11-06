#!/usr/bin/env bash
# Browser tests against production builds of every app, with files running side by side. Faster and
# steadier than a dev server, which compiles each page as it's first asked for. Needs Docker.
#
# It runs on its own ports, from `.env.e2e`, so it does not need `pnpm dev` stopped: the owner can
# keep testing while a run goes on. Only another run of this script clashes with it.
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

# Every process below inherits these, and they beat the values in `.env`, because neither Node's
# env-file loading nor `loadEnvFile` in the Next.js configs overwrites a variable already set.
set -a
# shellcheck disable=SC1091 # committed, and checked in by this repository on purpose
. ./.env.e2e
set +a

# The ports come from the URLs, so `.env.e2e` is the only place they are written down.
port_of() { printf '%s' "${1##*:}"; }
WEB_PORT="$(port_of "$WEB_URL")"
DASHBOARD_PORT="$(port_of "$DASHBOARD_URL")"
DOOR_PORT="$(port_of "$DOOR_URL")"

for port in "$API_PORT" "$WEB_PORT" "$DASHBOARD_PORT" "$DOOR_PORT"; do
  if lsof -iTCP:"$port" -sTCP:LISTEN -n -P >/dev/null 2>&1; then
    echo "Port $port is in use. Another browser run is going, so wait for it to finish." >&2
    exit 1
  fi
done

pnpm services:up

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

# `exec next start` rather than each app's `start` script, which has the dev port baked into it.
for app_port in "web:$WEB_PORT" "dashboard:$DASHBOARD_PORT" "door:$DOOR_PORT"; do
  app="${app_port%%:*}"
  pnpm --filter "@ticketpulse/$app" exec next start --port "${app_port##*:}" \
    >"$LOGS/$app.log" 2>&1 &
  pids+=($!)
done

for url in "$API_URL/health/ready" "$WEB_URL" "$DASHBOARD_URL/sign-in" "$DOOR_URL"; do
  for _ in $(seq 1 60); do
    curl -sf -o /dev/null "$url" && break
    sleep 1
  done
  curl -sf -o /dev/null "$url" || { echo "$url never came up. Logs are in $LOGS" >&2; exit 1; }
done

echo "Every app is up from its production build, on $E2E_DATABASE and its own ports."
echo "Dashboard $DASHBOARD_URL, storefront $WEB_URL, door $DOOR_URL. Logs are in $LOGS"

export E2E_WORKERS="${E2E_WORKERS:-3}"

# CI splits the suite across runners with E2E_SHARD=i/n. Playwright shards per file, and the two
# apps are sharded separately so neither ends up on one runner while the other is split.
#
# A plain string, not an array: macOS ships bash 3.2, where `"${arr[@]}"` on an **empty** array
# under `set -u` is an unbound variable and kills the script after every app has been built and
# started. That cost a whole run on 6 November 2026.
SHARD=""
if [[ -n "${E2E_SHARD:-}" ]]; then
  SHARD="--shard=$E2E_SHARD"
  echo "Running shard $E2E_SHARD of each app's suite."
fi

# shellcheck disable=SC2086 # deliberately unquoted: empty must expand to no argument at all
pnpm --filter @ticketpulse/dashboard test:e2e $SHARD "$@"
# shellcheck disable=SC2086 # same
pnpm --filter @ticketpulse/door test:e2e $SHARD
