#!/usr/bin/env bash
# Fails when a migration depends on SQL newer than the oldest PostgreSQL we might deploy on.
#
# Why this exists: the integration suite replays the whole migration chain against postgres:18.6,
# and local development runs the same image, so a PostgreSQL 18 built-in such as uuidv7() passes
# every check. On an older server the chain would stop at that migration on the first deploy, on a
# path CI never runs.
#
# The floor is PostgreSQL 17. Raise it here, with a line in doc 16 saying why.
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

# A deployment runs the new migration before the old release stops, and there is no down
# migration: a rollback is the old code against the new schema (runbooks/bad-deployment.md). So a
# statement the old code can't survive has to say why it is safe, in a comment the reviewer reads:
#
#   -- safe to deploy: nothing has read this column since <release>
#
# Only for migrations from decision 600 on. The ones before it are already deployed.
SAFE_FROM=20261113090000
DESTRUCTIVE='DROP[[:space:]]+(TABLE|COLUMN)|RENAME[[:space:]]+(COLUMN|TO)|SET[[:space:]]+NOT[[:space:]]+NULL|ALTER[[:space:]]+COLUMN[^;]*[[:space:]]TYPE[[:space:]]'
unsafe=0

for file in "$MIGRATIONS"/*/migration.sql; do
  name=$(basename "$(dirname "$file")")

  if [[ ${name%%_*} -lt $SAFE_FROM ]]; then
    continue
  fi

  if grep -vE '^[[:space:]]*--' "$file" | grep -qiE "$DESTRUCTIVE" &&
    ! grep -qiE '^[[:space:]]*--[[:space:]]*safe to deploy:' "$file"; then
    printf 'Could break the release still running: %s\n' "$name"
    unsafe=1
  fi
done

if [[ $unsafe -eq 1 ]]; then
  echo
  echo "A migration that drops, renames, retypes or tightens a column runs while the old release is"
  echo "still serving. Split it (expand, deploy, contract), or add a '-- safe to deploy: <why>' line."
  exit 1
fi

echo "No new migration can break the release it deploys over."
