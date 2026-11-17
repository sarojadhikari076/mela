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

**Marketing site (580-587, 617, 618), live**, and **growth with no ad budget (650-653, doc 21):** plan, accounts, Buffer; emails name `SOCIAL_*` accounts.
**Party palaces (660-669, doc 22):** a second product line on this platform, new modules beside
ticketing, before D4 and Phase 5. **P1a and P1b are built** (670-674): what an organisation
offers, and a venue's halls, shifts, price card and booking terms at `/venue`.

## Phase P streams (decision 462)

The lead session integrates each finished slice onto `main`; stream branches are never pushed.
- **Build session, on `main`** (676-689): **P1c** (676), quote pricing (677), venue guard (678).
- **palace-bookings, worktree** (690-719): **P1d, P1e built** (690-704, doc 19); P1g's rules written (705-706), its steps wait on P1f.
- **palace-money, worktree** (720-749): **seams built** (720, 721); P1f's pure parts built (722-724:
  schedule, money due, takings, receipt); P1f (money in) next, on P1e.
- **Then** P1h (function sheet, forward book) and P1i (the demo seed), once P1f and P1g are in.

**Merged earlier:** A, money (462-470: ledger, rupee refunds, payouts, PAN/VAT invoices, tax
report); B, platform controls (490-501); C, discovery (520-534); D, gaps (550-571; D4's currencies
wait for P). Doc 12 has their checklists, doc 19 their tests.

**The whole-repository pass (413-424) is deployed:** tenant keys and CHECKs, the door app's cache,
abuse limits, encrypted OAuth tokens (**sign in with Google once on the live site**, doc 20),
refunds that can't stall, fewer statements on hot paths, accessible errors. Leftovers: doc 20.

## Next step

**Deployed through `8477bb66`** (14 Nov, `pnpm release all`: hardening 620-628 and growth 650-653;
all five green). The owner tests 620-628 on the live site (doc 19 names each decision), decides doc
20's "pre-launch pass", and reviews the marketing pages. **P1a, P1b and the tabs fix (675) are
committed, not pushed or released**: doc 19's "Party palaces" and platform item 23. **Building
now: the rest of P1** by the streams above, to demo standard for the palace visits from 4 Dec
(669). Pitching, TikTok and X (doc 21) go on. Open: oversell, Outlook, Apple Mail, LCP, Hobby.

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

- **P1c, pricing, guard** (17 Nov, 676-678): Saait dates; `priceQuote`; venues spare bookings.
- **The console's #185** (17 Nov, 675): a tab icon still streaming looped `loading.tsx`. Fixed.
- **P1a, P1b** (17 Nov, 670-674): offers and menus, venue grants; the `venues` module, `/venue`
  and Utsav's price card. Gates passed but for that loop, now fixed.
