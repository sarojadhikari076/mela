# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The pre-launch pass** (18 Nov, decisions from 731): three audits (backend and security, the
three frontends in a browser, engineering, DevOps and docs), then a design research round, then
fixes in slices on `main`. Landed so far: whole rupees (731), the late-refund race (732), the
storefront always signed out (733), team links that ask first (734), per-person rate limits (735),
quotes agreed in person (736), the private folder (737), SMS approval and per-number caps (738), palace
hardening: readable codes, the quote cap, cancelled bookings (739), Next 16.4.5, `pnpm gate` (800),
the docs: private material out of git, a readable decision log, ten ADRs (`docs/adr/`), and palace
families in My data and erasure (801), orphaned add-ons and releases copied as drafts (802), a
cap on code emails to one address (803), no second lookup text after a timeout (804),
complaints in the data export and no longer keyed by phone (805).

**What the owner decided on 18 Nov** (recorded as decisions as each slice lands):

- **Launch scope:** palace booking software in Nepal, and ticketing for UK and diaspora events
  through Stripe. Khalti, eSewa and rupee payouts read "Coming soon" until the Nepal company,
  merchant agreements and the lawyer's view exist.
- **Production stays the demo** until the 4 Dec palace visits, behind a demo mode (no indexing,
  empty sitemap, a banner); it is emptied for the real launch after them.
- **Approved:** staff record a quote agreed in person (736); SMS for a new organisation waits for
  staff approval; self-serve account deletion; Mela is the processor for palace families' data.
- **The repository stays private**; private material moves to a git-ignored `private/` folder.
- **New event keeps its steps**, tightened by design judgement; NPR is written whole (731).

**Built and live before this pass:** core ticketing end to end, Phase N's Nepal groundwork (426-461),
the marketing site (580-587), and P1, the palace booking book (660-730, doc 22).

## Next step

Continue the pass, in this order: demo mode and launch-scope copy;
the timezone, venue-field and terms blockers in the dashboard; account settings, deletion and
onboarding; the design direction from the research round across all three apps; the release gate
(`pnpm gate`) and docs restructure. Then the full gate, and the owner tests.

The audit reports for this pass are in `private/audits-2026-11-18/` (git-ignored, on the owner's
Mac); what is left of them goes into doc 20 as each slice lands.

## The deployment

**Deployed through `3742f455`** (18 Nov, `pnpm release all`): Railway (`api`, `worker`, `redis`),
Neon on PostgreSQL 18.6, three Vercel frontends each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390).
**`api.melatickets.com` is parked**; don't re-test the DNS. `pnpm ops` runs every service's CLI (613).
**The live database holds the demo seed** (reset 18 Nov, backup branch
`before-demo-seed-2026-11-18`): staff are `@melatickets.com` with `DEMO_PASSWORD`. No SMS goes out
live until Sparrow (doc 20).

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**
- The local `admin@` is named "Platform Admin" since 13 Nov, so `account.setup.ts` fails under
  `test:e2e:dev`; `pnpm test:e2e` uses its own database and is unaffected.
- After pulling a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and
  `pnpm openapi` with `pnpm --filter @mela/api-client generate` when an endpoint changed.

## Recent sessions (newest first, last three; `git log` has the rest)

- **Pre-launch pass** (18 Nov, from 731): above.
- **Phase P1 streams** (17-18 Nov, lead): P1c to P1i in three parallel streams, on `main` through
  `7580531a`; whole gate green there, e2e 247/249 with two load flakes that pass alone.
- **P1c, pricing, guard** (17 Nov, 676-678): saait dates; `priceQuote`; venues spare bookings.
