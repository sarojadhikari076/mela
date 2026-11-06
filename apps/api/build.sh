#!/usr/bin/env bash
# Builds the API without ever leaving `dist` missing.
#
# `pnpm dev` runs `node --watch dist/main-http.js` against this same directory, so a build that
# began `rm -rf dist` pulled the entry point out from under a running dev stack: the watcher failed
# to restart, the API stopped listening, and every page fell back to its "couldn't reach the
# server" state until someone noticed. It happened on 5 November 2026 and cost a browser-test run.
#
# So the new output is compiled beside the old one and moved into place at the end. `dist` goes
# from the old build to the new one in a single rename, which the watcher sees as a change and
# restarts cleanly. Stale files from deleted sources still go, because the directory is replaced
# rather than written over.
#
# Building somewhere else was tried, so that `pnpm test:e2e` would leave this directory alone, and
# reverted: the dev API restarted anyway, because Node's `--watch` reacts to a new directory under
# `apps/api/`, and turbo's `seed` task runs `dist/seed.js`, which such a build never writes. See
# doc 14, decision 314.
set -euo pipefail

cd "$(dirname "$0")"

rm -rf dist.next dist.old
tsc -p tsconfig.build.json --outDir dist.next

if [[ -d dist ]]; then
  mv dist dist.old
fi

mv dist.next dist
rm -rf dist.old
