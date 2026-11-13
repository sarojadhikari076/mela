#!/usr/bin/env bash
# Runs one of the deployment's CLIs with only its own tokens from `.env.deploy`:
#
#   pnpm ops railway logs --service worker
#   pnpm ops vercel env ls --environment production --cwd apps/web
#   pnpm ops wrangler r2 bucket list
#   pnpm ops neonctl branches list
#   pnpm ops stripe events list --limit 5
#   pnpm ops resend domains list
#   pnpm ops sentry issue list mela-ks/
#
# `.env.deploy` also holds the production DATABASE_URL and NODE_ENV=production, so sourcing it
# whole would hand both to a CLI that builds or reads its environment, which is how a command
# meant for one place reaches another. The file is read, never sourced, and each CLI is given its
# own keys and nobody else's. Tested by `ops.test.mjs`. Doc 10, decision 613.
set -euo pipefail

# The same image `stripe-listen.sh` runs, so there is one Stripe CLI to keep current.
STRIPE_CLI_IMAGE=stripe/stripe-cli:latest

# The keys each CLI reads, and nothing more.
ops_keys_for() {
  case "$1" in
    railway) echo RAILWAY_TOKEN RAILWAY_API_TOKEN ;;
    vercel) echo VERCEL_TOKEN ;;
    wrangler) echo CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID ;;
    neonctl) echo NEON_API_KEY ;;
    stripe) echo STRIPE_API_KEY ;;
    resend) echo RESEND_API_KEY ;;
    sentry) echo SENTRY_AUTH_TOKEN SENTRY_ORG ;;
    *) return 1 ;;
  esac
}

# Prints KEY=value for each named key the file defines, quotes removed. The last definition wins,
# as it does for Node's --env-file.
ops_tokens() {
  local file="$1" key line value
  shift

  for key in "$@"; do
    line="$(grep -E "^${key}=" "$file" | tail -1 || true)"
    [[ -n "$line" ]] || continue

    value="${line#*=}"

    if [[ ${#value} -ge 2 ]]; then
      case "${value:0:1}${value: -1}" in
        "''" | '""') value="${value:1:${#value}-2}" ;;
      esac
    fi

    printf '%s=%s\n' "$key" "$value"
  done
}

OPS_CLIS=(railway vercel wrangler neonctl stripe resend sentry)

# What the CLI must not inherit from the caller: the database, NODE_ENV, and every CLI's keys,
# so only the ones `.env.deploy` gives this CLI reach it.
ops_unset_flags() {
  local cli key

  printf -- '-u\n%s\n' DATABASE_URL DIRECT_DATABASE_URL NODE_ENV

  for cli in "${OPS_CLIS[@]}"; do
    for key in $(ops_keys_for "$cli"); do
      printf -- '-u\n%s\n' "$key"
    done
  done
}

ops_main() {
  local env_file="${OPS_ENV_FILE:-.env.deploy}" cli="${1:-}" keys line
  local -a tokens=() unset=()

  if ! keys="$(ops_keys_for "$cli")"; then
    echo "Usage: pnpm ops <railway|vercel|wrangler|neonctl|stripe|resend|sentry> [arguments]" >&2
    return 64
  fi

  if [[ ! -f "$env_file" ]]; then
    echo "No $env_file. Doc 17 says what goes in it." >&2
    return 1
  fi

  # shellcheck disable=SC2086 # the keys are one word each
  while IFS= read -r line; do
    tokens+=("$line")
  done < <(ops_tokens "$env_file" $keys)

  shift

  if [[ "$cli" == stripe ]]; then
    set -- docker run --rm -i -e STRIPE_API_KEY "$STRIPE_CLI_IMAGE" "$@"
  elif [[ "$cli" == sentry ]]; then
    # A token from `sentry auth login` would otherwise win over the one named here.
    tokens+=(SENTRY_FORCE_ENV_TOKEN=1)
    set -- sentry "$@"
  else
    set -- "$cli" "$@"
  fi

  while IFS= read -r line; do
    unset+=("$line")
  done < <(ops_unset_flags)

  exec env "${unset[@]}" "${tokens[@]}" "$@"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  cd "$(dirname "$0")/.."
  ops_main "$@"
fi
