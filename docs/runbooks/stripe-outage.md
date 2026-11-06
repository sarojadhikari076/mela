# Stripe is down or refusing

**You are here if:** payments are failing for everyone, or Stripe's status page says so.

Check status.stripe.com first. If it is them, there is nothing to fix here, and the job is to stop
making it worse for buyers and organisers.

## What still works without Stripe

- Free events sell normally. They never reach Stripe.
- Every page, the dashboard, the door app and check-in work.
- Holds still work, and lapse after 15 minutes, so nothing stays reserved for a buyer who cannot
  pay.

## What to do

1. **Do not unpublish paid events** unless the outage is long. A buyer who sees "closed" goes
   elsewhere; a buyer who sees "payment failed, try again" usually comes back. Holds lapsing means
   nobody's capacity is stuck.
2. **Say so, once, where buyers look.** There is no status page yet (doc 12, Phase 8), so for now
   that is the organiser telling their own audience.
3. **Expect a backlog afterwards.** When Stripe recovers, webhooks for everything that happened
   during the outage arrive at once. That is fine: replaying is idempotent. See
   [webhook-backlog.md](webhook-backlog.md).
4. **Leave refunds alone during an outage.** A refund row exists before Stripe is called, so a
   refund started now and failed is retried by the sweep. Starting a bulk refund during an outage
   means a run with most of its refunds failed, which is noisy to read afterwards.

## If it is not Stripe but one organiser

A single organiser's payments failing is not an outage. It is almost always their connected
account:

- Settings → Payouts shows what Stripe says about their account, refreshed hourly and by webhook.
- An account that has lost its capabilities cannot take money. Checkout refuses anything with a
  price before any hold, and again before payment, so no buyer gets through to a failure.
- An account that was closed or disconnected reads Disconnected for good (decision 277). The way
  back is connecting again from Settings, which makes a new Stripe account in the same row. Orders
  keep the old account's id, so their refunds still work.

## If the platform itself is restricted

Stripe can restrict a platform account, and that stops every organiser at once. Nothing in the code
can help. Keep the records clean, read Stripe's restricted business rules before launch, and have
an email ready to send organisers that explains it is us, not them.
