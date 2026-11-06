# Payments at Stripe but no orders here

**You are here if:** a buyer says they paid and has no ticket, or Stripe shows payments that have no
order in the dashboard.

## This is designed for and it fixes itself

A buyer who closes the tab before the confirmation page relies on a webhook. If the webhook is lost,
**reconciliation finds the payment within 5 to 15 minutes** and makes the order, the tickets and the
email. That job runs every 10 minutes over open payments.

So the first thing to do is check the time. If it is less than 15 minutes since the payment, wait.

## If it is longer than that

1. **Is the worker running?** Reconciliation is a job. See [stuck-queue.md](stuck-queue.md) first,
   because this is usually that.

2. **Are the webhooks arriving at all?** Stripe's dashboard, Developers → Webhooks, shows each
   endpoint's recent deliveries and their response codes. 4xx means we refused them:

   | Response | Cause |
   |---|---|
   | 400, signature | The endpoint's secret does not match `STRIPE_WEBHOOK_SECRET` or `STRIPE_ACCOUNT_WEBHOOK_SECRET`. The two endpoints have **different** secrets |
   | 404 | Wrong URL. Check it against the deployed API's address |
   | 503 | The API was unavailable. Stripe retries, so this heals |

3. **Replay them.** Stripe will resend any event from its dashboard. Replaying is safe: every
   webhook and payment action is idempotent by rule, and replaying one changes nothing. This is the
   normal fix and it is boring on purpose.

4. **Confirm the order exists**, then look at its timeline. It records what the system did and when,
   so you can see whether it came from the webhook or from reconciliation.

## What a buyer should be told

"Your payment went through and your tickets are on their way — check your email in the next fifteen
minutes." Then check it actually happened. Never tell them to pay again, and never make them a free
order to make up for it: that leaves two orders and one payment.

## If the money is there and the tickets cannot be issued

This is the serious case: the payment succeeded but the tickets were taken by someone else while the
hold had lapsed. The code already handles it — it refunds that buyer automatically and never
oversells — and the refund appears in the order's history. Check Stripe shows the refund, then tell
the buyer plainly that the tickets went while they were paying and their money is back.

## Afterwards

Each missed webhook reconciliation finds is logged as an error. If it happens more than once, do not
let it stay a log line: a Sentry alert rule on it is what turns this into something you hear about
rather than something a buyer tells you about.
