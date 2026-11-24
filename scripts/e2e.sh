#!/usr/bin/env bash
# Browser tests against production builds of every app, with files running side by side. Faster and
# steadier than a dev server, which compiles each page as it's first asked for. Needs Docker.
#
# It runs on its own ports, from `.env.e2e`, so it does not need `pnpm dev` stopped: the owner can
# keep testing while a run goes on. Only another run of this script clashes with it.
#
# The run gets its own environment, from `.env.e2e`: a `mela_e2e` database dropped and
# recreated here, Redis database 1 and its own buckets. So a run always starts from the seed alone,
# nothing it writes reaches the database the owner is looking at, and nothing is left to clean up.
# `pnpm test:e2e:dev` is the exception: it drives a running `pnpm dev`, on the owner's own data.
set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f infra/compose.yaml)
E2E_DATABASE=mela_e2e
E2E_REDIS_DATABASE=1

# Every process below inherits these, and they beat the values in `.env`, because neither Node's
# env-file loading nor `loadEnvFile` in the Next.js configs overwrites a variable already set.
set -a
# shellcheck disable=SC1091 # committed, and checked in by this repository on purpose
. ./.env.e2e
set +a

# Every git worktree of this repository shares Docker's containers, the `mela_e2e` database, Redis
# database 1 and the ports below, so only one run may go at a time across all of them (decision
# 462). The port check further down is not enough on its own: it runs minutes before the servers
# bind, so two runs started together both pass it, and the second one's `DROP DATABASE … WITH
# (FORCE)` destroys the first one's database mid-run. A directory in the shared git directory is
# the lock, because `mkdir` either creates it or fails, in one step, on every filesystem.
LOCK_DIR="$(cd "$(git rev-parse --git-common-dir 2>/dev/null || printf '%s' "${TMPDIR:-/tmp}")" && pwd)/mela-e2e.lock"
LOCK_WAIT_MINUTES="${E2E_LOCK_WAIT_MINUTES:-90}"

release_lock() {
  if [[ "$(cat "$LOCK_DIR/pid" 2>/dev/null)" == "$$" ]]; then
    rm -rf "$LOCK_DIR"
  fi
}

acquire_lock() {
  local waited=0 holder
  until mkdir "$LOCK_DIR" 2>/dev/null; do
    holder="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
    # A holder that has gone, or a lock whose holder died before writing its pid a minute ago,
    # is cleared rather than waited on forever.
    if { [[ -n "$holder" ]] && ! kill -0 "$holder" 2>/dev/null; } ||
      { [[ -z "$holder" ]] && [[ -n "$(find "$LOCK_DIR" -maxdepth 0 -mmin +1 2>/dev/null)" ]]; }; then
      echo "Clearing a browser-run lock left by a run that is no longer going."
      rm -rf "$LOCK_DIR"
      continue
    fi
    if ((waited == 0)); then
      echo "Another browser run is going, in $(cat "$LOCK_DIR/where" 2>/dev/null || echo 'another worktree'). Waiting for it to finish."
    fi
    if ((waited >= LOCK_WAIT_MINUTES * 60)); then
      echo "Gave up after $LOCK_WAIT_MINUTES minutes waiting for the other browser run." >&2
      exit 1
    fi
    sleep 10
    ((waited += 10))
  done
  printf '%s' "$$" >"$LOCK_DIR/pid"
  printf '%s' "$PWD" >"$LOCK_DIR/where"
}

acquire_lock
trap release_lock EXIT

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

# A worker listens on no port, so the loop above cannot see one left over from an earlier run —
# and a second worker on the same queues takes jobs this run is waiting for. That shows up as a
# test timing out on an email that another process already delivered, which is the hardest kind of
# failure to read: the product did the right thing and the wrong worker did it.
#
# `pnpm dev`'s own worker is fine and expected, because this script runs on its own ports so the
# owner can keep testing (CLAUDE.md).
#
# Telling them apart needs the PARENT. `node --watch` runs the script in a child process, and that
# child's own argv carries no `--watch` -- so a check that reads only the worker's own command line
# marks every dev worker as a leftover and refuses to run whenever `pnpm dev` is up, which is
# exactly the case the separate ports exist to allow.
stray_workers() {
  pgrep -f 'dist/main-worker\.js' | while read -r pid; do
    parent=$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')
    case "$(ps -o command= -p "$pid" 2>/dev/null)$(ps -o command= -p "${parent:-1}" 2>/dev/null)" in
      *--watch*) ;;
      *) ps -o pid=,command= -p "$pid" ;;
    esac
  done
}

if [ -n "$(stray_workers)" ]; then
  echo "A worker from an earlier browser run is still going. Stop it before running again:" >&2
  stray_workers >&2
  exit 1
fi

# Compose resolves the storage service's bind-mounted config against this checkout, so `up` from a
# second worktree would recreate the storage container under the owner's running `pnpm dev`. When
# every service is already running there is nothing to start, so leave them alone.
configured="$("${COMPOSE[@]}" config --services | sort)"
running="$("${COMPOSE[@]}" ps --status running --services 2>/dev/null | sort)"
if [[ "$configured" != "$running" ]]; then
  pnpm services:up
fi

# Turborepo filters a task's environment to the variables it declares (decision 290), so a run can
# seed the development database while reporting success. So prove it, rather than trusting it: the
# right database before, and rows in it afterwards.
case "$DATABASE_URL" in
  *"/$E2E_DATABASE") ;;
  *)
    echo "Refusing to run: DATABASE_URL does not point at $E2E_DATABASE. Check .env.e2e." >&2
    exit 1
    ;;
esac

psql_postgres() {
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U mela -d postgres -q "$@"
}

psql_e2e() {
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U mela -d "$E2E_DATABASE" -tAq "$@"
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

pnpm turbo run build --filter=@mela/api --filter=@mela/web \
  --filter=@mela/dashboard --filter=@mela/door

LOGS="$(mktemp -d)"
pids=()

# Asking politely and then making sure. A plain `kill` and `wait` can leave a worker running after
# a run: BullMQ drains in-flight jobs before it exits, which takes longer than the shell waits, and
# the next run would then have two workers racing for the same queues. So: TERM, a few seconds to
# go quietly, then KILL whatever is still there.
#
# `pnpm --filter … exec next start` is backgrounded through pnpm, so `$!` is pnpm's pid and the
# server is its child. Killing the parent alone orphans the server, which is why the children go
# first.
stop() {
  local pid
  for pid in "${pids[@]}"; do
    pkill -TERM -P "$pid" 2>/dev/null || true
  done

  kill -TERM "${pids[@]}" 2>/dev/null || true

  local waited=0
  while ((waited < 50)); do
    kill -0 "${pids[@]}" 2>/dev/null || break
    sleep 0.1
    ((waited += 1))
  done

  for pid in "${pids[@]}"; do
    pkill -KILL -P "$pid" 2>/dev/null || true
  done

  kill -KILL "${pids[@]}" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap 'stop; release_lock' EXIT

(cd apps/api && exec node --env-file-if-exists=../../.env dist/main-http.js) >"$LOGS/api.log" 2>&1 &
pids+=($!)
(cd apps/api && exec node --env-file-if-exists=../../.env dist/main-worker.js) >"$LOGS/worker.log" 2>&1 &
pids+=($!)

# `exec next start` rather than each app's `start` script, which has the dev port baked into it.
for app_port in "web:$WEB_PORT" "dashboard:$DASHBOARD_PORT" "door:$DOOR_PORT"; do
  app="${app_port%%:*}"
  pnpm --filter "@mela/$app" exec next start --port "${app_port##*:}" \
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

# A failing test runs once more, so a flake costs its own few seconds rather than the whole run
# (decision 1102). Playwright reports one that passes on the retry as flaky, not failed, and the gate
# names each one so it gets fixed. `E2E_RETRIES=0` turns this off, as when chasing a flake.
export E2E_RETRIES="${E2E_RETRIES:-1}"

# CI splits the suite across runners with E2E_SHARD=i/n. Playwright shards per file, and the two
# apps are sharded separately so neither ends up on one runner while the other is split.
#
# A plain string, not an array: macOS ships bash 3.2, where `"${arr[@]}"` on an **empty** array
# under `set -u` is an unbound variable and kills the script after every app has been built and
# started.
SHARD=""
if [[ -n "${E2E_SHARD:-}" ]]; then
  SHARD="--shard=$E2E_SHARD"
  echo "Running shard $E2E_SHARD of each app's suite."
fi

# Both suites always run, and the script fails if either did. Stopping at the first failure would
# let one dashboard flake skip every door test, so a broken scanner could pass for a flaky list.
failed=0
# shellcheck disable=SC2086 # deliberately unquoted: empty must expand to no argument at all
pnpm --filter @mela/dashboard test:e2e $SHARD "$@" || failed=1
# shellcheck disable=SC2086 # same
pnpm --filter @mela/door test:e2e $SHARD || failed=1
exit "$failed"
