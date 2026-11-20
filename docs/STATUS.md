# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**Phase M, the mobile apps, is planned and comes next** (20 Nov; decisions 966-981, ADRs 0011 and
0012, doc 23, doc 12's Phase M), and M1 is being built. Two Expo apps on HeroUI Native share the
web's `contracts`, `pricing`, `i18n` and API client: **Mela Business** (palace, door, box office,
organiser, console) first, aimed at the first paying palace; then **Mela** (buyers, families,
guests), with buyer accounts on the web and in the app. **The owner decided on 20 Nov:** two apps,
staff first; personal Apple and Google accounts until the company exists; buyer accounts with five
ways in and guest checkout kept; the whole console in Mela Business, last; Expo's free tier.

**P2, the family pack, is built, merged and live** (20 Nov, decisions 914-965; doc 22, doc 12's P2):
the family's page and delegates (P2a), households (P2b), passes and arrivals (P2c), the sagun
ledger (P2d), the page from abroad (P2e). P2's exit test needs real functions. **Before it, 18-20
Nov:** the pre-launch pass (731-816), the redesign's two waves (740-870), the palace demo (908-913).

**What the owner decided on 18 Nov:**

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.

**Built and live before:** ticketing end to end, Phase N (426-461), the site (580-587), P1 (660-730).

## Next step

**Building Phase M's M1** (doc 12). **Done:** `apps/business` on Expo SDK 58 with HeroUI Native,
the `mobile` catalog, Jest, and the gate's checks; `pnpm build` bundles both platforms and proves
one React (982, 983); pnpm 11.28.13 keeps each project's optional peers its own (984). The
API serves the apps: Better Auth 1.7.26 with its Expo plugin, the origin guard naming the app,
`GET /v1/app-versions` (985, 986). `packages/native` holds the shared theme (987), auth and API
clients; Mela Business signs in with a password and two-step code, switches organisation and
signs out, in English and Nepali, proved by Jest (988). **Now:** the build Mac's toolchain. The
Android SDK (platform 37.0, NDK 27.1, a Pixel image) is installing into `~/Library/Android/sdk`,
licences accepted by the owner; watchman is skipped, as it conflicts with Homebrew's `thrift`.
**Next:** a Pixel emulator, `pnpm --filter @mela/business android`, sign in against `pnpm dev`;
then iOS once **the owner** installs Xcode and runs doc 20's `sudo` line; then M1's rest (doc 12).

## The deployment

**Deployed through `54293cf3`** (20 Nov, gated, every service; `STORAGE_ENDPOINT` added to the
storefront's Vercel project for the QR upload): Railway (`api`, `worker`, `redis`),
Neon on PostgreSQL 18.6, three Vercel frontends each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390).
**`api.melatickets.com` is parked**, but the apps need it (M0, 975). `pnpm ops` runs every service's CLI (613).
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
- After pulling a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and
  `pnpm openapi` with `pnpm --filter @mela/api-client generate` when an endpoint changed.

## Recent sessions (newest first, last three; `git log` has the rest)

- **Mobile apps** (20 Nov, lead): research and plan (doc 23, 966-981, ADRs), then M1a: `apps/business` (982, 983).
- **P2's integration** (20 Nov, lead): P2a-P2e onto `main`, 914, 915, test isolation, gated, released, live reseeded.
- **P2d and P2e** (20 Nov, P2d/P2e session): `gifts` with the offline gift table (950-957); `abroad` (958-965).
