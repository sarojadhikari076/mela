# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The phones' second pass is built** (24 Nov, 1082, `138ff7f7`): Material 3's type sizes, row
menus and swipes, list and pill counts, blurred short sheets, labels that focus; its API is live
(`d29739fc`). **Walked on Android** (1083): Material's scrim, menu icons, no-match words. **The
owner's iPhone has Release builds of both apps** at `711b2751` against the live demo (personal
team, 24 Nov, until 1 Dec), and **their Redmi the Android APKs** (`private/builds/2026-11-24-android-1083/`).

**Phase M, the mobile apps** (20 Nov; 966-981, ADRs 0011, 0012, doc 23): **Mela Business** (palace,
door, box office, organiser, console), then **Mela** (buyers, families, guests), on HeroUI Native.

**Built and live:** P2 (914-965), ticketing, Phase N (426-461), the site, P1 (660-730), the demo.
**What the owner decided on 18 Nov:**

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.

## Next step

**Phase M, M1 to M5, is built** (doc 12), on the iOS simulator only: the shell (982-994), the
palace's day (995-1002), the door (1003-1007), the box office (1008), the organiser (1009-1016,
gated `ed98ea81` at 1012; R1 waits on M0's store accounts), the phone's design system (1015).
**M6 is built** (23 Nov): the account (1017), the team (1018), general and plan (1019), venue
setup (1020), branding, profile and activity (1021), sign-up (1022), payments, tax and the rupee
check (1025-1027), the start page (1028), event setup (1023) with attendees and issues (1024).
**M7, the console, is built** (1029-1032): every `/platform` page but "View as organiser". **B1 is built** (1033, 1034, 1046, 1047): accounts by code or password, in Mela and on the
storefront (`/sign-in`, `/account`). **Mela** (1035-1051, `apps/mobile`, Metro on 8082): Discover,
Search, events, checkout to Stripe's sheet, Tickets offline, links, Account; B5 (1042-1045) the
family pack; B6 (1048-1051) problems, complaints, your data and deletion, legal pages and six
pushes. B5's and B6's exit tests passed on the simulator. The storefront's account downloads and
deletes too (1052). Android (1053). One mark, no-cover posters (1054). **The audit's fixes**
(1055-1079). The gate's first run found a lock wait answered as a 500 under load, now a 503 busy
(1072); its second found a reporter's first name surviving erasure (1073); the third passed.
**Planned (24 Nov):** functions first, a family planner and vendor marketplace: doc 24, ADR 0013
(proposed), decisions 1087-1101, doc 12's Phase K. **Next:** K0 in December, then K1 test-first.
**Also waiting on the owner:** the live emails (1086) on Gmail on the iPhone, and a yes for the gate's fixes: cap its
turbo concurrency, cache the API suites, `--resume`, one browser retry listed as flaky, and `FieldsetUntilHydrated`
in the shared form fields (57 of 61 forms take typing before they hydrate, the browser suite's usual flake).

## The deployment

**Deployed** (24 Nov): `api` and `worker` at `048d4bd0` (1086's emails, released past a gate that failed only on two flaky tests, since fixed), the apps at `f32b3753`, which
read the new API unchanged. Railway (`api`, `worker`, `redis`), Neon on PostgreSQL 18.6, three Vercel frontends
each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390). **`api.` serves
the API** for the phones and the web apps' `/v1` (24 Nov, 1076). `pnpm ops` runs every service's CLI (613).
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

- **Emails, one open page** (24 Nov, lead): the owner's iPhone showed Gmail's dark mode turning the dark header light over a dark card, and boxes squeezing the words; every email is now one light 560px column with hairlines, tinted callouts and a ticket pass in the brand colour (1086). The gate then failed on two flaky dashboard browser tests, both fixed (doc 20). Not yet in a real inbox until `pnpm release backend`.
- **Android's second pass** (24 Nov, lead): 1082 walked on the emulator in both apps, light, dark and Nepali; the blur's grey fallback, menu icons, a swipe's colour through a fading row and "No orders yet" under a search fixed (1083); a Release build now reads the live addresses with none set, as the morning's builds shared links to this Mac (1084); every Android release build, the morning's too, closed at launch until R8 kept Room's database, now in the shared config (1085).
- **Functions first** (24 Nov, lead): three research passes and the owner's 13 answers made a plan (private artifact `Af1kQpYCoMnwphF82wtpby`), recorded as doc 24, ADR 0013, decisions 1087-1101 and Phase K (K, as the audit's findings are F-numbered). No code changed.
