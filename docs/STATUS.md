# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**Phase M, the mobile apps, is being built** (20 Nov; decisions 966-981, ADRs 0011 and 0012,
doc 23, doc 12's Phase M). Two Expo apps on HeroUI Native share the web's `contracts`, `pricing`,
`i18n` and API client: **Mela Business** (palace, door, box office, organiser, console) first,
aimed at the first paying palace; then **Mela** (buyers, families, guests). **Owner, 20 Nov:** two
apps, staff first; personal store accounts until the company exists; buyer accounts on web and app,
five ways in, guest checkout kept; the whole console in Mela Business, last; Expo's free tier.

**P2, the family pack, is built and live** (20 Nov, 914-965; doc 22): the family's page and
delegates, households, passes and arrivals, the sagun ledger, the page from abroad; its exit test
needs real functions. **Before it:** the pre-launch pass (731-816), redesign (740-870), demo (908-913).

**What the owner decided on 18 Nov:**

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.
- **Built and live before:** ticketing end to end, Phase N (426-461), the site (580-587), P1 (660-730).

## Next step

**Phase M, M1 to M5, is built** (doc 12), on the iOS simulator only: M1 (982-994) the shell; M2
(995-1002) the palace's day; M3 (1003-1007) the door; M4 (1008) the box office; M5 (1009-1016,
gated `ed98ea81` at 1012; R1 waits on M0's store accounts) the organiser's Home, orders, issues,
events, money and pushes; the design system (1015, doc 04's "Mela Business on a phone"), twice.
**M6 is built** (23 Nov): the account (1017), the team (1018), general and plan (1019), venue
setup (1020), branding, profile and activity (1021), sign-up (1022), payments, tax and the rupee
check (1025-1027), the start page (1028), event setup (1023) with attendees and issues (1024).
**M7, the console, is built** (1029-1032): every `/platform` page but "View as organiser".
**B1 is built** (1033, 1034, 1046, 1047): accounts reach orders through proved contacts, by
code or password, in Mela and on the storefront. **Mela** (1035-1045, `apps/mobile`, Metro on 8082): Discover, Search, event pages, checkout
to Stripe's sheet, Tickets with QR codes offline, links from the storefront, Account; **B5**
(1042-1045): Functions, the family's page, quotes, receipts, invitations and passes, the gift table
offline, the ledger, the page from abroad (exit test passed on the simulator). **The storefront's sign-in**
(1046, 1047): `/sign-in`, `/account` with tickets, functions, contacts. **Next:** B6 and push (1048 on). Not gated.

## The deployment

**Deployed through `54293cf3`** (20 Nov, gated, every service; `STORAGE_ENDPOINT` added to the
storefront's Vercel project for the QR upload): Railway (`api`, `worker`, `redis`),
Neon on PostgreSQL 18.6, three Vercel frontends each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390). **`api.` is
parked**, but the apps need it (M0, 975). `pnpm ops` runs every service's CLI (613).
**The live database holds the demo seed** with P2 (wiped and reseeded 20 Nov after the release, by
the owner's call; Neon branch `before-demo-seed-2026-11-20`, R2 copy in `private/backups/`): staff
are `@melatickets.com` with `DEMO_PASSWORD`. No SMS goes out live until Sparrow (doc 20).

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state.
- Utsav's families: the Shresthas (host `9841000001`) have delegates, households, a ledger and a
  page from abroad; the Karkis (`9851000002`) and Bhattarais (`9801000003`) have households.
  Codes land in Mailpit as `977<number>@sms.localhost`. Passes come from the worker.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**
- After a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and `pnpm openapi`.

## Recent sessions (newest first, last three; `git log` has the rest)

- **B5, families and guests in Mela** (23 Nov, a side session): the family pack on the phone (1042-1045), the web's family rules moved to `@mela/buyer-core`, `Stepper` and `SumLine` to `@mela/native`; Mela's page ends, line-up chip and hold clock fixed to doc 04.
- **B1 and Mela** (23 Nov, lead): buyer accounts' API (1033), sign-in by code (1034), the storefront's sign-in and account (1046, 1047), Mela's start and the apps' shared `@mela/native` and `@mela/config/expo` (1035), an order's actions and offline proved (1036), discovery (1038), checkout (1039), `@mela/buyer-core` (1037), links (1040), kept tickets (1041).
- **M6, account and settings** (23 Nov, lead): pushes (1016), account (1017), team (1018), general and plan (1019), venue (1020, a fork), branding, profile, activity (1021), sign-up (1022), payments, tax, rupee check (1025-1027), start page (1028), event setup (1023, 1024, a fork reviewed on the simulator), the console (1029-1032); venue helpers shared.
