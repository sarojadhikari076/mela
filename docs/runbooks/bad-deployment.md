# A bad deployment

**You are here if:** something worked before the last deploy and does not now. Sentry has a spike
of new issues, or `/health/ready` is 503, or buyers are seeing errors.

## Roll back first, diagnose second

Every schema change is backward compatible by rule (doc 10), so the previous version runs against
the current database. That is what makes rolling back safe, and it is why the rule exists.

1. **Railway**, for the API and worker: `pnpm ops railway deployment list --service api`, take the
   last `SUCCESS` before the bad one, and
   `pnpm ops railway api 'mutation { deploymentRollback(id: "<deployment id>") }'`. Do the api
   service and the worker together, because they share a codebase and a queue. The dashboard's
   Deployments → Redeploy does the same.
2. **Vercel**, for the three Next.js apps: `pnpm ops vercel ls --cwd apps/web`, then
   `pnpm ops vercel rollback <previous deployment url> --cwd apps/web` (and `apps/dashboard`,
   `apps/door`). Instant, because the build already exists.

A push deploys nothing until decision 614 is reversed, so the next push cannot undo a rollback. The
fix goes out with `pnpm release` (`runbooks/release.md`).
3. Check `/health/ready` and the `version` it reports. It should be the commit you rolled back to.
4. Buy a test ticket. That exercises the database, Redis, the queue, Stripe and email in one go.

**Do not roll back a migration.** Prisma has no down migrations here, by design. If the new
migration is the problem, write a new migration that fixes it forward.

That only works if the old code can run on the new schema, so a migration that drops, renames,
retypes or tightens a column is split: add the new shape, deploy, then remove the old one in a
later release. `pnpm check:migrations` fails a new migration that does it in one step unless it
says why it is safe, in a `-- safe to deploy:` comment (decision 600).

## Then find out what happened

- Sentry, grouped by release. The first new issue after the deploy is usually the cause.
- Railway's logs for the api and worker services, filtered to `ERROR`.
- `git log --oneline` between the two versions. With one slice per commit, the suspect list is
  short.

## If the worker is the problem

The API can sell tickets while the worker is down: holds, checkouts and payments all happen in the
request. What stops is everything the worker does — ticket emails, scheduled publishes, hold expiry,
reconciliation.

Nothing is lost while it is down. The outbox keeps every event that has not been published, and
`OutboxRelay` picks them up when it comes back. That is the whole point of the outbox, and
`test/outbox.test.ts` proves it.

So if only the worker is broken, you can leave the API serving while you fix it. Tell nobody to
worry; tickets will arrive late.

## If you cannot roll back

Put the API into a state where it refuses cleanly rather than half-works:

- A checkout that cannot finish is worse than a shop that says it is closed. If payments are
  broken, unpublish the events that are on sale from the dashboard, or pause their tickets.
- Holds lapse by themselves after 15 minutes, so nothing stays reserved.

## Afterwards

Write what happened into doc 20 while you still remember, including what the symptom looked like
from a buyer's side. The next person reading it has no memory of tonight.
