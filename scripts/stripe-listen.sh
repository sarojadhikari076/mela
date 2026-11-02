#!/usr/bin/env bash
# Forwards real test mode webhooks to the local API, using the key in .env, so nobody needs
# `stripe login`. Stripe won't send both kinds of event to one address, hence two listeners.
set -euo pipefail

STRIPE_API_KEY="$(grep -E '^STRIPE_SECRET_KEY=' .env | tail -1 | cut -d= -f2-)"
export STRIPE_API_KEY

API=http://host.docker.internal:4000/v1/webhooks/stripe
IMAGE=stripe/stripe-cli:latest

docker run --rm -e STRIPE_API_KEY "$IMAGE" listen --all-thin --forward-to "$API/accounts" &
exec docker run --rm -e STRIPE_API_KEY "$IMAGE" listen \
  --events payment_intent.succeeded,refund.created,refund.updated,refund.failed --forward-to "$API" --forward-connect-to "$API"
