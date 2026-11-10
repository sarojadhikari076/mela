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

**A second, whole-repository quality pass is under way**, at the owner's request. Doc 18 holds
what the first settled; nothing it rejected is reopened. **Pushed through 422; CI green.**

- **Database (413).** Composite tenant keys, CHECKs on three text vocabularies, two indexes.
  Two migrations, deployed with 420. Packages (414): `'GBP'` and London spelled once.
- **Door app (415).** Its service worker was caching the API: attendee names in plain cache, and
  the 12-hour offline limit never arriving. Excluded by path. A failed scan no longer freezes it.
- **Abuse and money (417, 418).** Payment won't start on an event that stopped selling; public
  routes are rate-limited by address, not session; a Stripe reconnect gets a new account;
  OAuth tokens are encrypted. **Sign in with Google once after the next deploy** (doc 20).
- **API (416).** One refund can no longer stall the sweeper; calendar links no longer carry the
  order token; error logs print the error; an event manager's bell no longer 404s.
- **Money and jobs (419).** A paid checkout that can't become an order is refunded, never kept;
  a promo code and a payment start can't both land; jobs catch up within a run.
- **Hot paths (420).** Ticket list 27 statements to 13, checkout 43 to 26, door sync 17 a scan to
  3, held by `query-budgets.test.ts`. The test databases of three sweep files were never their own.
- **CI and size (421, 422).** CI on `d6095a6` failed twice: the ratchet ran unbuilt and the event
  page took zod. Fixed in `7571677`, green. 47 files over the 300-line rule split; warnings 267→233.

**Every file has been read. What is not yet fixed is in doc 20, "Found by the whole-repository
pass"**, about 45 items. **The push ran two migrations on deploy; sign in with Google once.**

## Next step

**The gate on the last commit:** `check`, `coverage` and `build` pass. `test:e2e`: dashboard 173
of 174, the `issues.spec.ts` drawer flake (doc 20); door 7 of 7. The storefront has no browser
suite, so its split is proved by its component tests only. **Stage explicit paths.**

**Then work down doc 20's "Found by the whole-repository pass"**: the frontend findings, then the
history-narrating comments. Check the storefront's checkout and order page by hand once (422).

Behind it, as before: `issues.spec.ts`, **the oversell gate** (2FA off on a deployed organiser,
then `BUYERS=100 CAPACITY=1 pnpm load:oversell`), Outlook and Apple Mail, LCP. **Going public
waits on the name** (doc 16).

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

- Whole-repository pass: database keys and CHECKs, the door worker's API cache, rate limits,
  mismatched payments, catching-up jobs, query budgets, test isolation. 413 to 420.
- Found why CI went red on the sheets push and fixed it: a live beat no longer throws away a
  navigation the person asked for. 412.
- A **page rail** under the header says a page is coming. 411.
