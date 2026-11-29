# Mela

Self-serve ticketing for festivals and independent events, and booking software for Nepal's party
palaces, on one platform. This file is for coding agents working in the repository. The owner,
Saroj, sets the direction, reviews every change, tests every feature and makes the decisions. Act
on this file and the docs without asking for the project to be explained.

Project overview, decisions and rules: @docs/00-start-here.md

Live project state: @docs/STATUS.md

## Start of every session

1. Read the status above: what's built, what's broken, what comes next. With no task from the
   owner, continue from its "Next step".
2. Check `git log --oneline -20` and `git status`. If they disagree with the status, trust Git and
   correct the status.
3. Read only the docs for the area you're about to change:

| Working on | Read |
|---|---|
| Choosing work, phase checklist | `docs/12-roadmap-delivery-plan.md` |
| Feature behaviour and priority | `docs/03-product-requirements.md` |
| UI and copy | `docs/04-ux-design-system.md` |
| Packages, versions, modules, repo layout | `docs/05-system-architecture.md` |
| Database and state machines | `docs/06-domain-model.md` |
| Pricing, holds, checkout, payments, refunds, plans, seating, check-in, jobs | `docs/07-critical-flows.md` |
| Endpoints | `docs/08-api-design.md` |
| Auth, privacy, legal | `docs/09-security-privacy-compliance.md` |
| Hosting, releases, observability | `docs/10-infrastructure-operations.md`, `docs/runbooks/` |
| Code rules, testing, definition of done | `docs/11-engineering-standards.md` |
| Why something was decided | `docs/adr/`, then `docs/14-decision-log.md` |
| Risks and unanswered questions | `docs/16-risks-open-questions.md` |
| Anything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| Party palaces, halls, bookings, the family pack | `docs/22-party-palaces.md` |
| Families' functions, vendors, requests, offers, reviews (Phase K) | `docs/24-marketplace.md` |
| The mobile apps, Mela and Mela Business | `docs/23-mobile-apps.md` |
| Testing a built feature as the owner; marketing; research | `private/docs/` (git-ignored, on the owner's Mac only) |

## How work happens

- `docs/` is the single source of truth. If the code and the docs disagree, stop and resolve it.
- Work only on `main`: no pull requests. Parallel work uses worktrees on local branches, rebased
  onto `main` and fast-forwarded in once they pass the gate (decision 462).
- Build one vertical slice, make it pass, commit it locally, then start the next.
- **The repository is public** (ADR 0016). **A push to `main` runs CI and deploys nothing.**
  Production changes only through the Release workflow (or `pnpm release` from the owner's Mac),
  for a finished flow that CI has passed and the owner has tested (`docs/runbooks/release.md`).
  Never turn on deploys from a push.
- While working, run only what the change touches: its package's tests, typecheck and lint, one
  integration file, one browser spec. Run `pnpm gate` once a whole slice is done, before asking the
  owner to test it: CI runs the same steps after the push, and a red `main` is fixed first.
- **Nothing private goes in a commit**: not `private/`, not a real person's or customer's data,
  not a secret. Gitleaks runs in the commit hook and over the whole history in CI.
- **Commits carry no AI attribution**: no `Co-Authored-By` trailer for an agent and no
  "Generated with" line, in commits, pull requests or docs. Conventional Commits, as doc 11 says.
- Follow the tested versions in doc 05: no overrides, forced installs or pre-release versions.
  Check a library's current API with Context7 before using it.
- Write tests first for anything touching money, inventory, auth or tenancy.
- Plans use phases and exit tests, never dates or time estimates.
- Test as the seeded accounts so the owner sees the same data: `admin@mela.com` (also a
  platform admin), `manager@`, `finance@` and `door@mela.com`, `seller@mela.com` (box office,
  Dhun Live), `support@mela.com` (platform support). Nobody has a password (ADR 0015): sign in
  with the code emailed to the address, which lands in Mailpit (http://localhost:8025), or a
  mobile's texted code, which lands there as `977<number>@sms.localhost`. New features add realistic data to
  `apps/api/src/seed/`. The seed keeps one event in each state: don't add tickets or orders to
  Community Picnic, or events to Lantern Rooms.
- **Tests never write to the development database.** `pnpm test:e2e` makes and drops its own
  `mela_e2e`, and the integration suite runs its own containers. `pnpm test:e2e:dev` is the one
  exception, for quick iteration only.
- Other sessions may share this checkout: commit by path (`git commit -- <paths>`), and never edit
  files while a commit's hook is running.

## Every slice commit updates the docs

In the same commit: `docs/STATUS.md` (always, **under 80 lines**), `docs/20-known-problems.md`
(anything broken, unfinished or left out, for a reader with no memory of this session),
`docs/12-roadmap-delivery-plan.md` (tick what's done), `docs/14-decision-log.md` (any decision),
`docs/16-risks-open-questions.md` (any new risk), and any other doc the change made stale. Add the
owner's test steps to `private/docs/19-owner-test-guide.md`, which is never committed.

## Before ending a session

`docs/STATUS.md` says exactly where the work stopped and the precise next step. Tell the owner
what's ready to test and how.

## Commands

Run these from the repository root. Node 24 and pnpm 11, as `package.json` pins.

| Command | What it does |
|---|---|
| `pnpm install` | Installs everything. A peer conflict fails the install on purpose |
| `pnpm dev` | Starts services, applies migrations, seeds, and runs every app in watch mode |
| `pnpm gate` | `check`, `coverage`, `test:one-connection`, `build` and `test:e2e` in one go, as CI does, then stamps the commit for `pnpm release`. Skips a step that passed on the same inputs, so after a failure just run it again (`--fresh` runs all), and names browser tests that passed only on their retry. Refuses a dirty tree or a `pnpm dev` running from the same checkout; a worktree gates beside the owner's |
| `pnpm check` | Formatting, migration SQL, lint, types, module boundaries, unit tests, the warning ratchet, dead code and duplication. **Stop `pnpm dev` first:** it rebuilds `apps/api` under it |
| `pnpm test` | Unit tests, and the storefront's component tests in Chromium. First run: `pnpm --filter @mela/web exec playwright install chromium` |
| `pnpm coverage` | The unit and integration suites (real Postgres, PgBouncer and Redis, in Docker), failing if money, inventory, auth or tenancy lose coverage. Use it rather than `pnpm test:integration` |
| `pnpm test:e2e` | The browser suite against production builds on ports 3100-3102 and 4100, so `pnpm dev` can stay up. About 5 minutes plus the build; worktrees queue for it. One file: `bash scripts/e2e.sh e2e/<file>`. First run: `pnpm --filter @mela/dashboard exec playwright install chromium` |
| `pnpm test:one-connection` | The integration suite on a one-connection pool: a request that reads on a second connection while its transaction holds one fails. Part of `pnpm gate` |
| `pnpm test:e2e:dev` | The browser suite against a running `pnpm dev`. **Writes to the development database**, and takes no arguments; for one file, `pnpm --filter @mela/dashboard exec playwright test e2e/<file>` |
| `pnpm build` | Builds every package and app. Needs `pnpm dev` stopped |
| `pnpm format` | Formats the repository |
| `pnpm db:seed` / `pnpm db:reset` | Adds the shared test accounts and data (safe to repeat) / puts the development database back to the seed, after asking. Both refuse anything but a local database |
| `pnpm db:migrate` | Creates and applies a migration after a schema change |
| `pnpm openapi` | Regenerates `packages/api-client/openapi.json` after an endpoint changes; then `pnpm --filter @mela/api-client generate` |
| `pnpm platform:grant <email> <ADMIN\|SUPPORT>` | Gives an existing account a platform role, and logs it |
| `pnpm payouts:reseal` | Moves sealed bank account numbers and families' sagun ledgers onto the newest `PAYOUT_SEAL_KEYS` key, before a key or `BETTER_AUTH_SECRET` is rotated (`runbooks/leaked-secret.md`) |
| `pnpm release <all\|backend\|frontends\|api\|worker\|web\|dashboard\|door>` | Deploys the pushed `main` commit: the API first, then the worker and the apps, then asks each site for a page. Refuses a dirty tree, an unpushed HEAD, or a commit neither CI nor `pnpm gate` has passed (`--skip-gate` overrides). The Release workflow runs the same script: `gh workflow run release.yml -f target=all` |
| `pnpm ops <cli> <arguments>` | Runs `railway`, `vercel`, `wrangler`, `neonctl`, `stripe`, `resend` or `sentry` against the deployment with only that CLI's keys from `.env.deploy` (doc 10, doc 17) |
| `pnpm stripe:listen` | Forwards Stripe test webhooks to the local API. Needs `pnpm dev` |
| `pnpm load:oversell` | k6 runs 100 buyers at one ticket and checks the database. Needs `pnpm dev` |
| `pnpm worktree:setup [--seed]` | Readies a git worktree: its own `.env`, database and `node_modules` |
| `pnpm --filter <package> <script>` | One script in one package, such as `pnpm --filter @mela/api test` |

Versions live in the `catalog:` in `pnpm-workspace.yaml`. Don't keep a `minimumReleaseAgeExclude`
entry: if pnpm adds one, pin the newest version that passes the age gate instead.
