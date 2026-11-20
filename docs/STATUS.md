# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**P2, the family pack, is built and merged** (20 Nov, decisions 914-965; doc 22, doc 12's P2):

- **P2a**, the family's page `/ne/f/<booking>`, opened by a texted code, with delegates (922-925).
- **P2b**, households invited by their own links, their answers and the headcount (926-929).
- **P2c**, household passes ("how many?" at the door) and arrivals (930-933). A function follows
  its booking: confirmed, moved or cancelled (934-936).
- **P2d**, the sagun ledger, written at an offline gift table, for the family alone (950-957).
- **P2e**, the page from abroad, with its blessings and the hall's screen (958-965).

Built in three sessions and merged with decisions 914 (`FamilyPages` is access alone) and 915
(the gate runs beside a `pnpm dev` from another checkout). P2's exit test needs real functions.
**Before it, 18-20 Nov:** the pre-launch pass (731-816: audits, money, security and palace fixes,
`pnpm gate`, ten ADRs), the redesign's two waves (740-870) and the polished palace demo (908-913).

**What the owner decided on 18 Nov:**

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.

**Built and live before:** ticketing end to end, Phase N (426-461), the site (580-587), P1 (660-730).

## Next step

**Ready for the owner.** `main` is gated with P2 in it. Run `pnpm db:reset`: P2 adds seven
migrations and seeds delegates, households, passes, a ledger and a page from abroad. Then work
through the test guide's "P2, the family pack" section, then `pnpm release` and a live reseed.
Before that release, put `STORAGE_ENDPOINT` on the storefront's Vercel project (doc 20's launch
settings). Live families can't get a code until Sparrow is set up.
**Next to build:** P3, quiet dates (doc 12), unless the 4 Dec visits answer doc 16's P2
questions first (plates on arrivals, venue door staff, the ledger's legal role).
**Live staff need two-step for `/platform`**: with none, the console says so, not a 500 (907).

## The deployment

**Deployed through `f856b8f6`**, the dashboard through `586ab2f3` (19 Nov, `--skip-gate` by the
owner; the gate's one failure was the quote spec's lost press, fixed): Railway (`api`, `worker`, `redis`),
Neon on PostgreSQL 18.6, three Vercel frontends each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390).
**`api.melatickets.com` is parked**; don't re-test the DNS. `pnpm ops` runs every service's CLI (613).
**The live database holds the demo seed** (wiped and reseeded 19 Nov after that release, no backup
branch, by the owner's call): staff are `@melatickets.com` with `DEMO_PASSWORD`. No SMS goes out
live until Sparrow (doc 20).

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state.
- Utsav's families: the Shresthas (host `9841000001`) have delegates, households, a ledger and a
  page from abroad; the Karkis (`9851000002`) and Bhattarais (`9801000003`) have households.
  Codes land in Mailpit as `977<number>@sms.localhost`. Passes come from the worker.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**
- After pulling a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and
  `pnpm openapi` with `pnpm --filter @mela/api-client generate` when an endpoint changed.

## Recent sessions (newest first, last three; `git log` has the rest)

- **P2's integration** (20 Nov, lead): P2a-P2e onto `main`, 914, 915, test isolation, gated.
- **P2d and P2e** (20 Nov, P2d/P2e session): `gifts` with the offline gift table (950-957); `abroad` (958-965).
- **P2a to P2c** (20 Nov, P2 session): design (920, 921), the family's page, households, passes and
  arrivals (922-933), and a function that follows its booking (934-936).
