#!/usr/bin/env bash
# Puts the development database back to the seed: drops it, replays the migrations, seeds it, and
# empties the storage buckets so no image outlives the row that pointed at it. Redis goes with it,
# because a queued job for a dropped row is worse than no job.
#
# Browser tests no longer touch this database, so a reset is for a database the owner has made a
# mess of by hand. Anything created by hand goes, including an organisation connected to a real
# Stripe test account, which has to be connected again afterwards.
set -euo pipefail

cd "$(dirname "$0")/.."

# Read from .env the way Node does, so the script resets whatever the apps connect to.
from_env_file() {
  [[ -f .env ]] || return 0
  sed -n "s/^$1=//p" .env | tail -1
}

DIRECT_DATABASE_URL="${DIRECT_DATABASE_URL:-$(from_env_file DIRECT_DATABASE_URL)}"

# shellcheck source=scripts/local-database.sh
source scripts/local-database.sh

if ! is_local_database "$DIRECT_DATABASE_URL"; then
  echo "Refusing to reset: DIRECT_DATABASE_URL is not a local database." >&2
  exit 1
fi

DATABASE="${DIRECT_DATABASE_URL##*/}"
DATABASE="${DATABASE%%\?*}"

if [[ "$DATABASE" == *e2e* ]]; then
  echo "Refusing to reset: $DATABASE is the browser suite's database, which pnpm test:e2e owns." >&2
  exit 1
fi

for port in 3000 3001 3002 4000; do
  if lsof -iTCP:"$port" -sTCP:LISTEN -n -P >/dev/null 2>&1; then
    echo "Stop pnpm dev first: port $port is in use, and its connections hold the database open." >&2
    exit 1
  fi
done

if [[ "${1:-}" != "--yes" ]]; then
  echo "This deletes everything in the \"$DATABASE\" database and reseeds it."
  read -r -p 'Type "reset" to go ahead: ' answer
  [[ "$answer" == reset ]] || { echo 'Nothing was changed.'; exit 1; }
fi

COMPOSE=(docker compose -f infra/compose.yaml)

pnpm services:up

psql_postgres() {
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U mela -d postgres -q "$@"
}

# FORCE closes the pooler's cached connections, which would otherwise hold the database open.
psql_postgres -c "DROP DATABASE IF EXISTS $DATABASE WITH (FORCE)"
psql_postgres -c "CREATE DATABASE $DATABASE"
"${COMPOSE[@]}" exec -T redis redis-cli -n 0 flushdb >/dev/null

pnpm db:deploy
pnpm turbo run seed --filter=@mela/api -- --reset-storage

echo "The \"$DATABASE\" database is back to the seed. Start pnpm dev again."
