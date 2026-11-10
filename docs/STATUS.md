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
what the first settled; nothing it rejected is reopened. **All local, nothing pushed.**

- **Database (413).** Four foreign keys now carry the tenant, CHECKs hold three text
  vocabularies, two indexes added. **Two migrations run on the next deploy.**
- **Shared packages (414).** `'GBP'` and `'Europe/London'` are spelled once and lint-guarded in
  the apps; `Intl` formatters are cached; the API client is seven modules, not one.
- **Door app (415).** Its service worker was caching the API: attendee names in plain cache, and
  the 12-hour offline limit never arriving. Excluded by path. A failed scan no longer freezes it.
- **API (416).** One refund can no longer stall the sweeper; calendar links no longer carry the
  order token; error logs print the error; an event manager's bell no longer 404s.

**Every file has been read. What is not yet fixed is in doc 20, "Found by the whole-repository
pass"**, about 60 items.

**Five commits are local and not pushed**, `bb32e93` (412) to `ef9dca2`. **Stage explicit
paths, never `git add -A`** (`deb212a`).

## Next step

**The full gate ran after `ef9dca2`: `check` and `build` passed, two steps did not.**
`coverage` failed on payments branches, 68.62% against 69%: the new Stripe permission-error
branch had no test. Three unit tests now cover it; **`pnpm coverage` has not been rerun**.
`test:e2e` was 173 of 174: `tickets.spec.ts` "cards move with the arrow keys" timed out, in code
this pass did not touch, and **the door suite never ran** because the dashboard's failed first. So
the new door test, "the service worker keeps the app and never an answer from the API", is
**still unproven**. Rerun `pnpm coverage` and `pnpm test:e2e` before anything else.

**Then work down doc 20's "Found by the whole-repository pass"**, API money and abuse items
first. The next frontend batch is read and not started: `StatusScreen`'s nested `<main>`, two
`h1`s under an event, `ConfirmDialog` always red, `settings/page.tsx` awaiting in series.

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

- Whole-repository pass: database keys and CHECKs, shared constants, the door worker's API
  cache, the refund sweeper. 413 to 416. Doc 20 lists what is left.
- Found why CI went red on the sheets push and fixed it: a live beat no longer throws away a
  navigation the person asked for. 412.
- A **page rail** under the header says a page is coming. 411.
