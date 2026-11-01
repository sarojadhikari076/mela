#!/usr/bin/env bash
# Runs k6 from its official image, so nobody has to install it. Needs `pnpm dev` running.
set -euo pipefail

exec docker run --rm -i \
  -e BUYERS="${BUYERS:-100}" \
  -e CAPACITY="${CAPACITY:-1}" \
  -v "$PWD/load-tests:/scripts:ro" \
  grafana/k6:latest run --quiet /scripts/oversell.js
