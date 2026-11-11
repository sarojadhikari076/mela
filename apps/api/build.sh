#!/bin/sh
# Builds the API without ever leaving `dist` missing.
#
# Plain POSIX `sh`, not bash, because this is the one script that also runs **inside the image**:
# `infra/docker/api.Dockerfile` builds on `node:alpine`, which ships BusyBox and no bash, so
# `bash build.sh` fails there with `sh: bash: not found` (decision 380). The script needs nothing
# bash gives it — there is no pipe here, so `pipefail` would buy nothing either.
#
# `pnpm dev` runs `node --watch dist/main-http.js` against this same directory, so a build that
# began `rm -rf dist` would pull the entry point out from under a running dev stack: the watcher
# fails to restart, the API stops listening, and every page falls back to its "couldn't reach the
# server" state until someone notices.
#
# So the new output is compiled beside the old one and moved into place at the end. `dist` goes
# from the old build to the new one in a single rename, which the watcher sees as a change and
# restarts cleanly. Stale files from deleted sources still go, because the directory is replaced
# rather than written over.
#
# Building somewhere else, so that `pnpm test:e2e` would leave this directory alone, does not help:
# the dev API restarts anyway, because Node's `--watch` reacts to a new directory under
# `apps/api/`, and turbo's `seed` task runs `dist/seed.js`, which such a build never writes. See
# doc 14, decision 314.
set -eu

cd "$(dirname "$0")"

rm -rf dist.next dist.old
tsc -p tsconfig.build.json --outDir dist.next

if [ -d dist ]; then
  mv dist dist.old
fi

mv dist.next dist
rm -rf dist.old
