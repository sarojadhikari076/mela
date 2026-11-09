#!/usr/bin/env bash
# Runs k6 from its official image, so nobody has to install it. Needs `pnpm dev` running, or
# API_URL, ORIGIN and BUYER_EMAIL set to point it at a deployment. See load-tests/oversell.js.
set -euo pipefail

exec docker run --rm -i \
  -e BUYERS="${BUYERS:-100}" \
  -e CAPACITY="${CAPACITY:-1}" \
  -e API_URL="${API_URL:-}" \
  -e ORIGIN="${ORIGIN:-}" \
  -e BUYER_EMAIL="${BUYER_EMAIL:-}" \
  -e ADMIN_EMAIL="${ADMIN_EMAIL:-}" \
  -e ADMIN_PASSWORD="${ADMIN_PASSWORD:-}" \
  -v "$PWD/load-tests:/scripts:ro" \
  grafana/k6:latest run --quiet /scripts/oversell.js
