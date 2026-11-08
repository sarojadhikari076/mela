# A big on-sale

**You are here if:** an organiser is putting tickets on sale at a known time and expects a crowd.

The load target is unproven beyond a laptop (doc 16). Everything below is about reducing the number
of unknowns on the day, not about trusting a number.

## The week before

- **Run the oversell test against the deployed stack**, not just locally:
  `BUYERS=100 CAPACITY=1 pnpm load:oversell` pointed at the deployed API. Exactly one sale.
- **Ask what "a crowd" means.** A thousand people at 9am is a different shape from a thousand over
  a day, and the first is the one that needs planning.
- **Check the event is actually ready**: the setup checklist in the dashboard, the tickets' sales
  windows, and the refund policy showing on the event page.
- **Read the event page on a phone, on mobile data.** Its LCP on a simulated mid-range phone is
  **3.87s to 4.72s** against a 2.0s budget (doc 11). The cover image is the element, and the cause
  is 40 requests contending on one origin rather than JavaScript weight. That is the open
  performance question and this is the one moment it matters.

## The day before

- **Freeze deployments.** Nothing goes out today. Say so out loud, to yourself, in writing.
- **Scale the API and worker up** in Railway. Two API instances cost little for a day and remove a
  single point of failure. The worker can stay at one: jobs are cluster-safe, and a second worker
  doubles the email throughput if that is the bottleneck.
- **Check Neon's connection limit** against the number of API instances times the pool size. The
  pooled endpoint is what the app uses precisely so this is not a problem, but check.
- **Confirm Sentry alerts reach you** on a device you will have in your hand.

## In the hour before

- `/health/ready` on every instance: database up, Redis up, worker running.
- The platform console's queues: nothing already backed up.
- Buy one real ticket yourself and get the email. End to end, on the live site.

## During

Watch three things, in this order:

1. **Payment success rate** in Stripe. A fall means something upstream of us.
2. **The queues** in the platform console. A growing waiting count means the worker cannot keep up:
   emails arrive late, which is survivable and worth saying nothing about.
3. **Sentry**, for anything new.

What not to do: do not deploy, do not restart the API "to be safe", and do not run `pnpm db:seed`
or anything else against production. If a hold looks stuck, it lapses in 15 minutes.

## If it falls over

The waiting room doc 12 promises does not exist yet. The blunt instruments available are:

- Scale up further, which takes a minute in Railway.
- Pause a ticket from the dashboard, which stops sales without unpublishing the event.
- Unpublish the event, which takes up to a minute to clear the public page's cache.

## Afterwards

Write down the real numbers — peak concurrent buyers, sales in the first minute, the slowest page —
into doc 16 beside the assumption they replace. That is the only way the load target stops being a
guess.
