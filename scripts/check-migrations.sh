#!/usr/bin/env bash
# Fails when a migration depends on SQL newer than the oldest PostgreSQL we might deploy on.
#
# Why this exists: a backfill called uuidv7(), a PostgreSQL 18 built-in, at eight sites. Every
# check passed, because the integration suite replays the whole migration chain against
# postgres:18.6 and local development runs the same image. On Neon offering 17, the chain would
# have stopped at that migration on the very first deploy, on a path CI has never run.
#
# The floor is PostgreSQL 17 until Neon's version is settled (doc 16). Raise it here, with a line
# in doc 16 saying why, once the owner creates the project and knows what they have.
#
# This is a text check, so it is cheap and runs with everything else. It cannot catch a version
# difference in behaviour, only in vocabulary. The real proof is replaying the chain against the
# floor version, which the integration suite should do once the floor is known.
set -euo pipefail

cd "$(dirname "$0")/.."

MIGRATIONS=packages/db/prisma/migrations

# Each entry is a regular expression and the version that introduced it.
TOO_NEW=(
  'uuidv7[[:space:]]*\(|18'
  'uuid_extract_timestamp[[:space:]]*\(|18'
  'uuid_extract_version[[:space:]]*\(|18'
  'RETURNING[[:space:]]+(OLD|NEW)\b|18'
  'json_table[[:space:]]*\(|17'
  'at[[:space:]]+local\b|17'
)

found=0

for entry in "${TOO_NEW[@]}"; do
  pattern=${entry%|*}
  version=${entry##*|}

  # Comments explain why something is avoided, so they must not trip the check.
  while IFS= read -r hit; do
    # grep prints path:line:content, so two fields come off before the SQL itself.
    content=${hit#*:}
    content=${content#*:}

    if [[ ${content#"${content%%[![:space:]]*}"} == --* ]]; then
      continue
    fi

    printf 'PostgreSQL %s only: %s\n' "$version" "$hit"
    found=1
  done < <(grep -rniE "$pattern" "$MIGRATIONS" --include='*.sql' || true)
done

if [[ $found -eq 1 ]]; then
  echo
  echo "Migrations must run on PostgreSQL 17. Use SQL available there, such as gen_random_uuid()."
  exit 1
fi

echo "Migrations use no SQL newer than PostgreSQL 17."
