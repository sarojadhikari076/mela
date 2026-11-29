# Project Status

The live state of the build: what is built, what is in progress, and the next step. Updated in
every slice commit, and kept under 80 lines so it can be read at the start of any session.

| Looking for | Read |
|---|---|
| Everything broken, unfinished or waiting on something outside the code | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| Why something was decided | `docs/adr/`, then `docs/14-decision-log.md` |
| What to do when something is wrong | `docs/runbooks/` |

## Where it stands

- **The repository is public** (29 Nov, ADR 0016): CI on every push and pull request, and
  releases through the Release workflow, which deploys only a commit CI has passed. CI's first
  run found Zod leaked into every storefront page and the event page over its byte budget (1141).
- **Built:** ticketing (Phases 1-4 and N: events, checkout, Stripe Connect, Khalti and eSewa,
  refunds, payouts, the offline door, the box office), party palaces (Phase P and the family pack),
  both phone apps (Phase M, M1-M7: Mela Business and Mela), one passwordless account for everyone
  with takers apart from providers (Phase A, ADR 0015), the vendor waitlist (K0) and the family's
  planner (K1.1-K1.6, with K1.3's booking mirror).
- **In progress:** K1.4, a function's guests and passes at home (1120, 1121), and K1.7, Mela's
  function hub: a family's own functions, starting one and keeping its plan (1114-1117).
- **Launch scope** (18 Nov): palace software in Nepal, and UK and diaspora ticketing through
  Stripe. Khalti, eSewa and rupee payouts read "Coming soon" until the Nepal company, merchant
  agreements and a lawyer's view exist (decision 427).
- **Paused:** payment plans and reserved seating (1094); the AI helpers come last in Phase K.
- **Production runs the demo seed** (`DEMO_MODE`) until the first palace visits in December.

## Next step

CI is green on the public repository at `d365d4a3` (29 Nov, two green runs in a row). Doc 20 holds
the two things CI saw once and left open: a hall-hold race's unexpected losing answer, and a
confirmation closing after a publish. Before the next release, the owner:

1. Grants Railway's and Vercel's GitHub apps access to the new `mela` repository, if they are
   limited to chosen repositories; the old one is the private `mela-archive` (1139).
2. Adds `RAILWAY_TOKEN` and `VERCEL_TOKEN` to the `production` environment
   (`gh secret set <name> --env production`, `runbooks/release.md`).
3. Routes mail for the `@melatickets.com` staff addresses (doc 16): after ADR 0015 they sign in
   by an emailed code. Then `gh workflow run release.yml -f target=all` releases it.

Then: release builds of both apps for the palace visits (doc 23); K1.4 and K1.7 to their exit
tests (doc 12); the event page back under its JavaScript budget (doc 20).

## The deployment

- **Released** 24 Nov: `api` and `worker` at `deb51bdb`, the apps at `f5c97376`. ADR 0015 and
  everything after it are not yet released.
- Railway runs `api`, `worker` and `redis`; Neon runs PostgreSQL 18.6; Vercel runs the three web
  apps, each proxying `/v1` to the API; R2 holds uploads; Cloudflare holds DNS for
  `melatickets.com` (388). `api.melatickets.com` serves the phones (1076). `pnpm ops` runs each
  provider's CLI with only its own keys (613).
- The live database holds the demo seed (reseeded 20 Nov; Neon branch `before-demo-seed-2026-11-20`),
  with `@melatickets.com` staff. No SMS goes out live until the Sparrow account exists (doc 20).

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state.
- Families: the Shresthas (`9841000001`; delegates, households, ledger, page from abroad), Karkis
  (`9851000002`), Bhattarais (`9801000003`), and the Pokharels (`9841000004`, an account with 12
  contacts and three functions at home; the bratabandha's public code is `pokharel-01`, and
  `seller@` is invited to it). Texted codes land in Mailpit as `977<number>@sms.localhost`.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live) and
  `support@mela.com`: no passwords, a code in Mailpit. `pnpm db:reset` restores the seed.
- After a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and `pnpm openapi`.

## Recent work (newest first; `git log` has the rest)

- **Public repository** (29 Nov, 1138-1144): history cleaned and published fresh, CI on every
  push, a Release workflow behind CI's pass, a new README. CI's first runs found Zod on every
  storefront page, pages over budget and specs that passed only on a fast Mac; each fixed.
- **ADR 0015** (25-29 Nov, 1128-1137): takers apart from providers, no passwords, invitations
  that travel. The suites found the policy guard blind to two-step (1134), Send invitations
  overcounting (1133), names on the storefront never saving (1136), and a route's kept state
  re-sending a spent code (1137); each fixed with a test.
