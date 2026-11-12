#!/usr/bin/env bash
# Makes a git worktree of this repository ready to build and test beside the main checkout, where
# the owner's `pnpm dev` runs (decision 462). Safe to repeat.
#
# A new worktree has no `.env`, since it is ignored, and no `node_modules`. It gets a copy of the
# main checkout's `.env` with both database addresses pointed at a database of its own on the shared
# Postgres container, `mela_wt_<worktree>`, so `pnpm db:migrate` and `pnpm db:seed` here can never
# touch the owner's `mela` database. Nothing else in `.env` changes: a worktree does not run
# `pnpm dev` (one stack at a time, on fixed ports), and `pnpm test:e2e` layers `.env.e2e` over it
# and queues behind any other worktree's run.
#
# Usage: pnpm worktree:setup [--seed]
set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f infra/compose.yaml)

main_checkout="$(git worktree list --porcelain | awk '/^worktree /{ print substr($0, 10); exit }')"
if [[ "$main_checkout" == "$PWD" ]]; then
  echo "This is the main checkout, which uses .env as it is. Nothing to do." >&2
  exit 1
fi

name="$(basename "$PWD" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '_')"
database="mela_wt_${name}"
database="${database:0:63}"

if [[ ! -f .env ]]; then
  if [[ -f "$main_checkout/.env" ]]; then
    cp "$main_checkout/.env" .env
    echo "Copied .env from $main_checkout"
  else
    cp .env.example .env
    echo "Created .env from .env.example, because the main checkout has none"
  fi
fi

# Direct to Postgres for both: the pooler serves one fixed database per instance (infra/compose.yaml).
url="postgresql://mela:mela@localhost:5544/${database}"
for key in DATABASE_URL DIRECT_DATABASE_URL; do
  if grep -q "^${key}=" .env; then
    # `-i.bak` then removing the backup is the one spelling GNU and BSD sed both accept.
    sed -i.bak "s|^${key}=.*|${key}=${url}|" .env && rm -f .env.bak
  else
    printf '%s=%s\n' "$key" "$url" >>.env
  fi
done
echo "This worktree's database is $database"

configured="$("${COMPOSE[@]}" config --services | sort)"
running="$("${COMPOSE[@]}" ps --status running --services 2>/dev/null | sort)"
if [[ "$configured" != "$running" ]]; then
  echo "Start the shared services from the main checkout first (pnpm services:up there)." >&2
  exit 1
fi

exists="$("${COMPOSE[@]}" exec -T postgres psql -U mela -d postgres -tAq \
  -c "SELECT 1 FROM pg_database WHERE datname = '${database}'")"
if [[ "$exists" != 1 ]]; then
  "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U mela -d postgres -q \
    -c "CREATE DATABASE ${database}"
  echo "Created $database"
fi

pnpm install
pnpm db:deploy

if [[ "${1:-}" == "--seed" ]]; then
  pnpm db:seed
fi

echo "Ready. Run pnpm check, pnpm coverage and pnpm test:e2e here; pnpm dev stays in the main checkout."
