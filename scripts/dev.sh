#!/usr/bin/env bash
# Starts everything for local development: services, migrations and all apps.
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env from .env.example"
fi

pnpm services:up
pnpm db:deploy
pnpm db:seed
exec pnpm turbo run dev
