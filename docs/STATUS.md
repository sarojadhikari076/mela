# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The pre-launch pass** (18-19 Nov, decisions 731-813): three audits, a design research round,
then fixes in slices on `main` (`git log` has each). Money and security: whole rupees, the
late-refund race, the storefront always signed out, team links that ask first, per-person rate
limits, SMS approval and caps, code-email caps, a key ring for sealed accounts (809), emails that
can't repeat on a retry (810) and link no Google font (811), resent texts keyed by job (812), lookup codes keyed by their code (814). Palaces: quotes agreed in person,
readable codes, the quote cap, cancelled bookings, families' privacy rights. Short tables hug their
rows (808). Doc 20 is now a one-line-an-item register, starting with the owner's launch settings.
Ops and docs: Next 16.4.6, `pnpm audit` in `pnpm check` (816), `pnpm gate`, private material out of git, ten ADRs (`docs/adr/`).
**The redesign is merged.** Wave 1 (740-797): the dashboard's status tones, workspace sidebar,
event header tabs and page templates; email-code sign-up, setup by country, a three-step first
event, account deletion; launch-scope claims, `DEMO_MODE`, `/palaces`, a focused checkout, a
two-column event page. Wave 2 (19 Nov): the venue's calendar, bookings search, booking page,
forward book, Takings, functions and halls (820-827); Settings as pages with one save bar, and
Account's Security, Preferences, Notifications and Organisations (840-848); checkout, the order
page, Find my tickets, Your data and the help form (860-870).

**What the owner decided on 18 Nov** (recorded as decisions as each slice lands):

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.
- **New event keeps its steps**, tightened by design judgement; NPR is written whole (731).

**P2, the family pack** (`claude/p2-family-eb2e7f`, 920-936): P2a, the family's page with delegates; P2b, households and RSVPs; P2c, household passes ("how many?" at the door), arrivals, and a function that follows its booking.
**P2d and P2e** (`claude/exciting-liskov-5761c9`, from P2a): P2d built, the sagun ledger and an offline gift table (950-957); P2e next (958-969).
**Built and live before:** ticketing end to end, Phase N (426-461), the site (580-587), P1 (660-730).

## Next step

**20 Nov: the gate, the palace demo and P2.** On `main`, gated (12 min, every suite green): the SMS
spec's cache window (908), an audit exception for Prisma's `effect` (913), the demo walked at 375px
and polished (909-912), and three specs that lost presses to the grid. **Ready for the owner:**
`pnpm db:reset`, the test guide's "The gate and the palace demo, polished", then `pnpm release`
and a live reseed. **P2:** P2a done (`cbfa3b23`, 922-925); `p2-family` builds P2b and P2c on
`claude/p2-family-eb2e7f`, and a card starts P2d and P2e from P2a (950-969). Merge all, then gate.
**Live staff need two-step for `/platform`**: with none, the console now says so, not a 500 (907).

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
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**
- The local `admin@` is "Platform Admin", so `account.setup.ts` fails under `test:e2e:dev` only.
- After pulling a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and
  `pnpm openapi` with `pnpm --filter @mela/api-client generate` when an endpoint changed.

## Recent sessions (newest first, last three; `git log` has the rest)

- **P2d, the sagun ledger** (20 Nov, P2d/P2e session): `gifts`, the gift table offline, sealed, tests (950-957).
- **P2a to P2c** (20 Nov, P2 session): design (920, 921), the family's page and delegates, households and RSVPs, household passes and arrivals (930-933), the function following its booking (934-936).
- **The gate, the palace demo and P2** (20 Nov, lead): 908-913 on `main`, gated; P2 in sessions.
- **Pre-launch pass, wave 2 and the owner's UI review** (19 Nov, lead): 814, wave 2's three streams,
  the gate's eight browser fixes (815), Next 16.4.6 with audit in check (816), three review streams.
