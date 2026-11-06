# Jobs are not running

**You are here if:** buyers are not getting ticket emails, a scheduled publish did not happen,
holds are not lapsing, or `/health/ready` says the worker is stopped.

Sales still work. Holds, checkouts and payments all happen in the request, so the shop is open. What
stops is everything the worker does.

## In order

1. **Is the worker running?**

   ```bash
   curl https://<api host>/health/ready
   ```

   `worker.status` is `running` only if a heartbeat was written recently. `stopped` means either the
   worker is down or Redis is.

2. **Is Redis up?** The same reply's `checks.redis`. If it is `down`, the API answers 503 and
   nothing will move until Redis is back. Railway's service page is the next stop.

3. **Is the worker crash-looping?** Railway's logs for the worker service. A crash on boot is almost
   always a missing or invalid setting: the env schema fails the boot with every problem named.

4. **Are jobs piling up?** The platform console at `/platform` shows queues and failures for
   whoever is on call. A growing waiting count with nothing completing means no worker. A growing
   failed count means a worker that runs and throws.

5. **What is failing, and why?** Failed jobs are kept, not discarded: `removeOnFail: false` makes
   the failed set the dead-letter record. The console shows each failure's reason with secrets
   removed (decision 276). A job that has run out of retries also reaches Sentry, once per job, from
   `ReportingWorkerHost`.

## Nothing is lost while the worker is down

Every event is written in the same transaction as the change it describes, and the relay publishes
it afterwards. So a worker that was away for an hour comes back and works through the hour.

Two consequences worth knowing at 2am:

- **Ticket emails arrive late, not never.** Do not reissue anything by hand.
- **Overdue scheduled publishes run on the next pass**, unless the event has already ended, which
  fails instead.

## If a job is genuinely poisoned

A job that fails every time, forever, and blocks nothing else — the queue is not ordered — can be
left in the failed set. It is a record. Fix the cause, then retry it from the console.

The one case to be careful with: anything in the refunds module. A refund row exists before Stripe
is called, so a failed refund job has not necessarily failed to move money. Check Stripe for that
payment before retrying, every time.

## Restarting the worker

Safe at any moment. Shutdown is graceful: it stops taking new jobs and lets running ones finish,
which `test/queue.test.ts` proves. A job interrupted anyway is retried, and every handler is written
to cope with being run twice.
