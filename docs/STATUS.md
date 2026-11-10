# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The guardrails, and what the audit found | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**CI was red on `main`, and it was a real bug rather than the load flake (412).** The sheets (410)
and the page rail (411) went up in one push, so `page-rail.spec.ts` ran in CI for the first time
and failed: `/audience` never became `?page=2`.

**A live beat was eating the navigation.** `LiveProvider` reads the page again with
`router.refresh()`, which refetches from the **root** and is therefore a new transition, and Next
writes the new address only once React commits. **One beat is not the bug** -- measured with the
guard removed, a single signal cost the navigation one round trip, 7.9s against 5.4s, and it still
landed. A *stream* of beats, while each refetch outlasts `REFRESH_GAP_MS` (both 3s), means nothing
ever commits and the address never changes at all. **CI supplied the stream for free:** 3 spec
files run side by side on one organisation, so another file's orders were real signals.

**The beat now gives way to the person.** It asks the page rail's counter -- `isBusy`, not
`isShowing`, whose two thresholds would both answer wrongly -- and takes the next clear moment
through `whenIdle`. Nothing is lost by waiting: a navigation is itself a server render.

**The regression test drives the signals itself**, over the `mela-live:<org id>`
`BroadcastChannel` `connectLive` already uses. Verified both ways: with the guard removed it
fails with CI's exact error; with it, 11/11 twice, and the full suite 173/174.

**`issues.spec.ts` failed again in the gate and the trace names it** (doc 20): **not** the live
beat but a drawer control torn down by **its own save** -- three root refreshes 606ms and 373ms
apart, inside the 3s beat, and a select that went disabled then detached. 412 does not touch it.

**Stage explicit paths, never `git add -A`** (`deb212a`).

## Next step

**Push, then check CI is green** -- `check`, `coverage`, `test:e2e`, `build` is the gate and is
what CI runs (407, 408). Then, none of it started: the `issues.spec.ts` suspect above, **the
oversell gate** (an organiser account on the deployment with **2FA off**, then
`BUYERS=100 CAPACITY=1 pnpm load:oversell`), **Outlook and Apple Mail**, and **LCP**, which misses
2.0s. **Going public waits on the name** (doc 16's trademark question). **Doc 16: 13 blockers.**

## The deployment

**The whole stack is live and working** on GitHub (`sarojadhikari076/mela`, private) and Railway:
Neon on PostgreSQL 18.6, 42 migrations, `api`, `worker` and `redis` SUCCESS, three frontends
through each app's own `/v1` proxy, R2. **Mela is on `melatickets.com`** (388; `.co.uk` waits for
launch): eleven Cloudflare records **all DNS only**, four hosts on HTTPS, the old `*.vercel.app`
URLs 403. Mail, Stripe and Google sign-in work on it, and so does the whole buyer loop -- paid
checkout, ticket email, scan at the door, mail in Gmail not spam. Stripe completes
**synchronously** via `/checkouts/:id/payment/confirm`; `API_URL` is the **dashboard** origin, or
Google goes cross-site (389, 390). **`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`;
**don't re-test the DNS**. Railway is on the entry plan and **its API refuses writes** -- set
secrets by hand (doc 20).

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events,
  each full, partial or empty so every screen is seen in each state (19). **The deployed database
  is separate.**
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed, taking anything made by hand with it.**

## Recent sessions

Newest first. Keep the last three. `git log` is the full record.

- Found why CI went red on the sheets push and fixed it: a live beat no longer throws away a
  navigation the person asked for. 412.
- A **page rail** under the header says a page is coming: indeterminate per 341, fed by a counted
  registry, silent under 180ms, with `AppLink` the one house anchor. 411.
- Every dialog, drawer and alert became one HeroUI Sheet: right on a pointer, up from the bottom
  on a phone, over one media query because HeroUI has no responsive placement. 410.
