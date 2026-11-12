#!/usr/bin/env bash
# Whether a database URL points at this machine. Sourced by `db-reset.sh`, and tested by
# `local-database.test.mjs`.
#
# The host is read from the URL's authority, the part between `://` and the first `/`, after its
# last `@`, so an address that merely contains `@localhost:` further along (in a query string or
# a path) is not taken for a local one. A glob on the whole URL passed such an address, and the
# migration step after the drop would then have run against the remote database.

is_local_database() {
  local url="$1" authority host

  case "$url" in
    postgres://* | postgresql://*) ;;
    *) return 1 ;;
  esac

  authority="${url#*://}"
  authority="${authority%%/*}"
  host="${authority##*@}"
  host="${host%%:*}"

  [[ "$host" == localhost || "$host" == 127.0.0.1 ]]
}
