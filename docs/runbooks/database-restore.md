# Restoring the database

**You are here if:** data is wrong or gone — a bad migration, a mistaken bulk action, or something
you cannot explain.

## Stop before you restore

A restore loses everything written since the point you restore to, including real sales. Almost
always there is a smaller fix.

| Symptom | Smaller fix |
|---|---|
| One order looks wrong | The order's timeline and the audit log say what happened to it, and by whom. Stripe says what was actually charged |
| Payments exist at Stripe but not here | Nothing is lost. See [webhook-backlog.md](webhook-backlog.md) |
| Sold counts look wrong | Holds lapse after 15 minutes and the sweeper returns them. Check the pool's `held` and `sold` before concluding anything |
| A migration failed halfway | Prisma runs each migration in a transaction, so it either applied or it did not. `prisma migrate status` says which |

## Point in time recovery

Neon keeps history, with a 5-minute recovery point target.

1. **Work out the exact moment** to go back to. The audit log, the order timelines and Sentry all
   carry timestamps. Choose the last moment you are sure was good.
2. **Restore into a new branch, never over the live database.** Neon's branching is what makes this
   safe: you get a copy at that moment, with its own connection string, and the live database keeps
   running.
3. **Look at the copy** before you do anything with it. Count the orders, find the rows you came
   for, and check the counts against Stripe.
4. **Decide what to move.** Usually it is a handful of rows, copied across by hand, not a whole
   database. Moving a whole database back means telling real buyers their orders are gone.
5. If you really must swap the live database for the copy, write down first which orders will be
   lost, and plan to tell those buyers before you do it.

## The two things a restore cannot bring back

- **Tickets, if `TICKET_SIGNING_SECRET` has changed.** It is not in the database. Keep it in a
  password manager and never rotate it.
- **Money.** Stripe is unaffected by anything that happens here. Refunds and payouts there are
  real whatever our database says, and reconciliation is how our records catch up.

## A personal data breach

If personal data was exposed rather than lost, the clock is a legal one: the ICO must be told within
**72 hours** of your becoming aware, where the breach is likely to risk people's rights.

1. Write down the time you became aware. That starts the clock.
2. Stop the exposure: rotate what leaked ([leaked-secret.md](leaked-secret.md)), close the hole.
3. Write down what data, how many people, and what the likely consequence is.
4. Report at ico.org.uk/for-organisations, even if you are not sure it is reportable. Ask the
   solicitor at the same time, not after.
5. Tell the people affected if the risk to them is high. The organiser is the controller for
   attendee data, so for their attendees you tell the organiser, and help them tell the people.

Doc 09 holds the duty. Nobody has rehearsed this.

## Monthly, when things are calm

Restore a branch into a scratch database and count the rows. An untested backup is not a backup,
and the first time you do this should not be the night you need it.
