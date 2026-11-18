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

**Phase N, Nepal and Nepalis abroad** (426-445): currencies, the provider seam, Khalti, eSewa, BS
dates and Nepali everywhere were deployed on 12 Nov. **Pushed 13 Nov (`bc87a25e`):** slice 8,
tickets by phone (447-455: SMS the buyer pays for, in 7 countries; Find my tickets and My data by a
proved number); slice 11, the box office (456-459: door staff and Sellers sell in the door app;
allocations, printing, takings by seller); the shutdown fixes (460, 461). Doc 19 items 17 to 28.

**Marketing site (580-587, 617, 618), live**, and **growth with no ad budget (650-653, doc 21):**
plan, accounts, Buffer; emails name `SOCIAL_*` accounts.
**Party palaces (660-669, doc 22):** a second product line on this platform, new modules beside
ticketing, before D4 and Phase 5. **P1, the booking book, is complete on `main`**: halls and
prices, saait dates, the calendar, holds, waitlist, quotes, money in, receipts, changes after
agreement, the forward book, function sheets and the demo palace (670-680, 690-710, 720-730).

## Phase P streams (decision 462), merged into `main`

P1 was built by the build session (676-680), palace-bookings (690-719) and palace-money (720-749),
with a lead session rebasing and fast-forwarding each slice. No stream branch is ahead of `main`.
Whole gate on `7580531a`: check, coverage, build green; e2e 247/249 + 9/9, and the two failures
(`switch-account`, `team`) pass alone (10/10), as doc 20's load flakes.

**The whole-repository pass (413-424) is deployed** (**sign in with Google once on the live
site**, doc 20). Leftovers: doc 20.

## Next step

**Deployed through `3742f455`** (18 Nov, `pnpm release all`, all five green: P1, the booking book,
with hardening 620-628 and growth 650-653 before it). Sites, API logs and Sentry clean after it.
**The live database was reset to the seed on 18 Nov** (runbook `deployed-demo-data.md`, backup
branch `before-demo-seed-2026-11-18`): Utsav has 17 bookings in every state, Sagun is empty, staff
are `@melatickets.com` with `DEMO_PASSWORD`. No SMS goes out live until Sparrow (doc 20), so the
family's SMS code works only locally. The owner tests P1 by doc 19's "Party palaces" sections,
rehearses "The palace demo, in five minutes" as `admin@` at Utsav for the 4 Dec visits, and decides
doc 20's "pre-launch pass". P2 waits for the visits (669). Open: oversell, Outlook, Apple Mail,
LCP, Hobby.

## The deployment

**The whole stack is live and working** on GitHub (private) and Railway: Neon on PostgreSQL 18.6, 73
migrations, `api`, `worker` and `redis` SUCCESS, three frontends through each app's own `/v1` proxy,
R2. **Mela is on `melatickets.com`** (388; `.co.uk` waits for launch): eleven Cloudflare records
**all DNS only**, four hosts on HTTPS, the old `*.vercel.app` URLs 403. Mail, Stripe and Google
sign-in work on it, and so does the whole buyer loop -- paid checkout, ticket email, scan at the
door, mail in Gmail not spam. Stripe completes **synchronously** via
`/checkouts/:id/payment/confirm`; `API_URL` is the **dashboard** origin, or Google goes cross-site
(389, 390). **`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`; **don't re-test the
DNS**. **`pnpm ops` runs all seven services' CLIs** (613, doc 10); Railway writes work now.

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state (19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**
- **The deployed database holds the same seed** (612): staff are `@melatickets.com`, all with
  `DEMO_PASSWORD` from `.env.deploy` (doc 19, "On the live site"). Your own accounts went with it.

## Recent sessions (newest first, last three; `git log` has the rest)

- **Phase P1 streams** (17-18 Nov, lead): P1c to P1i in three parallel streams, on `main` through
  `7580531a`. After a merge: `pnpm db:deploy`, both `generate`s and `pnpm db:seed`, for `pnpm dev`.
- **P1c, pricing, guard** (17 Nov, 676-678): Saait dates; `priceQuote`; venues spare bookings.
- **Pre-launch pass** (18 Nov, from 731): audit, then fixes in slices: whole rupees (731), refund
  race (732), storefront signed out (733), team links (734), per-person limits (735), quotes agreed
  in person (736).
- **Phase P1 streams** (17-18 Nov, lead): P1c to P1i in three parallel streams, on `main` through
  `7580531a`. After a merge: `pnpm db:deploy`, both `generate`s and `pnpm db:seed`, for `pnpm dev`.
- **P1c, pricing, guard** (17 Nov, 676-678): Saait dates; `priceQuote`; venues spare bookings.
- **Pre-launch pass** (18 Nov, from 731): a whole-codebase audit, then fixes in slices. Rupees are
  written whole (731); a late refund can't undo a parallel completion (732);
  the storefront is always signed out (733); a team link from another site asks first (734);
  signed-in rate limits count per person (735); staff can record a quote agreed in person (736).
