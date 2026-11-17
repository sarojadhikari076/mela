# Mela

Self-serve ticketing SaaS for festivals and independent events. AI builds the product, and the owner (Saroj) tests it and inspects the code. Read this file and act on it without asking the owner to explain the project.

Project overview, decisions and rules: @docs/00-start-here.md

Live project state: @docs/STATUS.md

## Start of every session

1. Use the status above to see what's built, what's broken and what comes next.
2. If the owner gives no specific task, continue from "Next step" in `docs/STATUS.md`.
3. Check `git log --oneline -20` and `git status`. If they disagree with the status file, trust Git and correct the file.
4. Read only the docs for the area you're about to change:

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
| Hosting, CI, observability | `docs/10-infrastructure-operations.md` |
| Code rules, testing, definition of done | `docs/11-engineering-standards.md` |
| Why something was decided | `docs/14-decision-log.md` |
| Risks and unanswered questions | `docs/16-risks-open-questions.md` |
| Testing a built feature as the owner | `docs/19-owner-test-guide.md` |
| Anything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| Marketing, social accounts, growth | `docs/21-marketing-and-growth.md` |
| Party palaces, halls, bookings, the family pack | `docs/22-party-palaces.md` |

## How work happens

- `docs/` is the single source of truth. If the code and docs disagree, stop and resolve it.
- Work only on `main`. No feature branches and no pull requests.
- Build one vertical slice, make it pass, commit it locally, then start the next.
- **A push to `main` runs no CI and deploys nothing** until Mela earns money and has real customers (decision 614). Push to GitHub as normal, whenever it is useful. Production changes only through `pnpm release`, by hand, for a finished flow that has passed the gate below and been tested by the owner (`docs/runbooks/release.md`). Never turn CI or automatic deploys back on without the owner saying so.
- Run `pnpm check`, `pnpm coverage`, `pnpm test:e2e` and `pnpm build` before asking the owner to test a feature, and again on the commit you release. They are what CI used to run, and with CI off nothing else will catch what they would have. **`pnpm coverage`, not `pnpm test:integration`:** it runs that same suite and holds the coverage floors for money, inventory, auth and tenancy, which CI checks and `test:integration` does not.
- Follow the tested versions in doc 05. No overrides, forced installs or pre-release versions.
- Plans use phases and exit tests. Never add dates or time estimates.
- Check current library docs with Context7 before using a library API.
- Write tests first for anything touching money, inventory, auth or tenancy.
- Don't start the next feature until the current one is verified, unless the owner says so.
- Test as the seeded account, `admin@mela.com` with `Admin@123`, so the owner sees the same data. Other roles use `manager@`, `finance@` and `door@mela.com` with the same password, and `seller@mela.com` is a box office Seller on Dhun Live. Admin is also a platform admin, and `support@mela.com` is platform support, for the console at `/platform`. New features add realistic data to `apps/api/src/seed/`, and `pnpm test:e2e` signs in as admin. Only journeys that need a brand-new user create one.
- **Tests never write to the development database.** `pnpm test:e2e` creates and drops its own `mela_e2e` database for each run, from `.env.e2e`, and `pnpm test:integration` runs its own containers. So a test may change seeded data freely, and must not depend on anything a person did by hand. `pnpm test:e2e:dev` is the one exception, and the owner's data is why it exists only for quick iteration.
- The seed keeps one event in each state, so every screen can be seen full, partial and empty. Keep it that way: don't add tickets or orders to Community Picnic, or events to Lantern Rooms.

## Every slice commit must update the docs

Include these in the same commit:

- `docs/STATUS.md`: always. **Keep it under 80 lines**: it is loaded into every session, so a detail that belongs in another doc has to go there instead.
- `docs/19-owner-test-guide.md`: how to test anything the slice built, step by step.
- `docs/20-known-problems.md`: anything broken, unfinished or deliberately left out, recorded as soon as you find it and written for a reader with no memory of this session.
- `docs/12-roadmap-delivery-plan.md`: tick finished checklist items.
- `docs/14-decision-log.md`: any new decision.
- `docs/16-risks-open-questions.md`: any new risk or open question.
- Any other doc the change made out of date.

## Before ending a session

Make sure `docs/STATUS.md` says exactly where the work stopped and the precise next step, so a new session can continue with no extra explanation. Tell the owner what's ready to test and how to test it.

## Commands

Run these from the repository root.

| Command | What it does |
|---|---|
| `pnpm install` | Installs everything. A peer conflict fails the install on purpose |
| `pnpm dev` | Starts services, applies migrations and runs every app in watch mode |
| `pnpm check` | Formatting, migration SQL, lint, types, module boundaries, unit tests, the warning ratchet, dead code and duplication — everything CI can tell you without Docker or a browser. **Stop `pnpm dev` first:** it rebuilds `apps/api`, and a running dev stack shares that output |
| `pnpm test` | Unit tests, plus the storefront's component tests in a real Chromium. First run on a machine: `pnpm --filter @mela/web exec playwright install chromium` |
| `pnpm test:integration` | Integration tests against real Postgres, PgBouncer and Redis. Needs Docker, and `pnpm dev` stopped |
| `pnpm coverage` | The unit and integration suites together, failing if money, inventory, auth or tenancy has lost coverage. Needs Docker. The floors live in `apps/api/vitest.config.ts` |
| `pnpm test:e2e` | Playwright tests in a real browser, for the dashboard and the door app, against production builds it starts itself, 3 files at a time, on a `mela_e2e` database it creates and drops each run. About 5 minutes plus the build. Needs Docker. **It runs on its own ports, 3100 to 3102 and 4100, so `pnpm dev` can stay up and the owner can keep testing; the dev API restarts for a couple of seconds during the run's build.** First run on a machine: `pnpm --filter @mela/dashboard exec playwright install chromium` |
| `pnpm test:e2e:dev` | The same tests one at a time against a running `pnpm dev`. Slower, but needs no build. **This one writes to the development database.** It takes no arguments: an extra path lands after the `&&` and the whole suite runs anyway, against the owner's data. For one file, `pnpm --filter @mela/dashboard exec playwright test e2e/<file>` (or `@mela/door`) |
| `pnpm build` | Builds every package and app. Needs `pnpm dev` stopped, for the reason above |
| `pnpm format` | Formats the repository |
| `pnpm db:seed` | Adds the shared local test accounts and data. Safe to repeat, and `pnpm dev` runs it. Refuses anything but a local development database |
| `pnpm db:reset` | Puts the development database back to the seed and empties the storage buckets. Asks first, and refuses a non-local database or a running `pnpm dev`. Anything made by hand goes with it |
| `pnpm platform:grant <email> <ADMIN\|SUPPORT>` | Gives an existing account a platform role, and logs it. How a new deployment gets its first admin. Inside the API image: `node dist/grant-platform-role.js` |
| `pnpm db:migrate` | Creates and applies a migration after a schema change |
| `pnpm stripe:listen` | Forwards real test mode webhooks to the local API, in Docker, using `.env`. Needs `pnpm dev` running |
| `pnpm release <all\|backend\|frontends\|api\|worker\|web\|dashboard\|door>` | Deploys the commit on GitHub's `main` to production: the API first, its migrations with it, then the worker and the apps together. Refuses a dirty tree or an unpushed HEAD. The only way to deploy (decision 614, `docs/runbooks/release.md`) |
| `pnpm ops <cli> <arguments>` | Runs `railway`, `vercel`, `wrangler`, `neonctl`, `stripe`, `resend` or `sentry` against the deployment, with only that CLI's keys from `.env.deploy`. Use it, not the dashboards or a sourced `.env.deploy`. Doc 10 has the examples, doc 17 the tokens |
| `pnpm load:oversell` | k6 runs 100 buyers at one ticket and checks the database. Set `BUYERS` and `CAPACITY` to vary it. Needs `pnpm dev` running |
| `pnpm prove:payment-plan <acct_id>` | Runs a whole payment plan on a connected account in Stripe test mode, with a test clock |
| `pnpm demo:record` | Records the captioned walkthrough to `apps/dashboard/demo/output`. Needs `pnpm dev` and `pnpm stripe:listen` |
| `pnpm openapi` | Regenerates `packages/api-client/openapi.json` after an endpoint changes |
| `pnpm --filter <package> <script>` | Runs one script in one package, such as `pnpm --filter @mela/api test` |

Versions live in the `catalog:` in `pnpm-workspace.yaml`. Don't keep a `minimumReleaseAgeExclude` entry: if pnpm adds one, pin the newest version that passes the age gate instead.
