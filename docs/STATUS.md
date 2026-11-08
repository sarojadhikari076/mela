# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The guardrails, and what the code audit found | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why it was decided | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**CI is green on GitHub Actions**, all eight jobs, and again on the recreated repository: its six
faults were environmental, not product defects (381, 382). Before that a pre-launch audit, whose two
serious findings each have a test that fails if they return (decisions 364 to 382).

**The code is on GitHub**, `sarojadhikari076/mela`, **private**, with the history rewritten and the
repository recreated from it, so the partner's name and the career plan are gone from every commit
*and* from GitHub's old objects (decision 383). Local gates: `pnpm check` 46/46, `build` 16/16,
`test:integration` 890, `test:e2e` 170 and 6.

## Next step

**Neon is done and proven** (decision 384): `meladb` on **PostgreSQL 18.6** in `aws-eu-west-2`, 42
migrations, and `transactions.test.ts` green on its pooled endpoint — 5 of 5, checked from the rows
it left, not its exit code. On the **free** plan; doc 10 budgets £15 for a paid one.

**The whole stack is up.** `api`, `worker` and `redis` are all SUCCESS on Railway, and
`/health/ready` answers 200 with `database: up`, `redis: up` and a live worker heartbeat. The api
had been starting perfectly and then being killed, because **`PORT` was unset** so Railway's health
check never found the port — a clean startup followed by `Stopping Container`, and nothing in the
logs to say why. `RELEASE` is empty: `${{RAILWAY_GIT_COMMIT_SHA}}` resolved to nothing.

**All three frontends answer 200, and signing in works.** It used to bounce back, because the apps
and the API are on unrelated public-suffix domains and the `sameSite: "lax"` cookie was stored
cross-site and never sent back. **Each app now proxies `/v1` through its own origin**, making the
cookie first-party with no domain needed (doc 20), proven by `pnpm test:e2e` before it shipped.
`admin@mela.com` is a platform ADMIN and owns both demo organisations.

**R2 is set up and all 15 required variables are in place** on both services: `mela-uploads` with
CORS and a one-day lifecycle rule, `mela-public` with a managed public domain. The pre-deploy
migration runs, after decision 387 found Railway execs that string as argv, so `cd … && …` could
never work. Two demo events are loaded and render. **Next: the release gate's own proof**,
`BUYERS=100 CAPACITY=1 pnpm load:oversell` against the deployed API — exactly one sale, or stop.

**Stage 1 cannot sell to a stranger**: Resend delivers only to its own account's address until a
domain is verified, and **no paid checkout has got past "Your details"** (doc 20).

**Going public now waits on the name, not on the code.** The history is clean and GitHub has
forgotten the old objects (decision 383). What is left is doc 16's **trademark question** for "Mela"
in classes 35, 41 and 42, which is a solicitor's and marked *before the name is used publicly*.
Decision 020 wants it public; CodeQL stays skipped while it is private, by design.

**The event page's LCP** is the open engineering question: 3.87s stored, 4.72s over three runs
against 2.0s — request contention, not script weight (docs 11, 20). **Doc 16 marks fourteen launch
blockers**, all the owner's.

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events, each
  full, partial or empty so every screen can be seen in each state (doc 19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed and takes anything made by hand with it.**
- A stray `test:e2e:dev` run left 4 accounts, 3 `Riverside <digits>` orgs and 1 note (doc 20).
- **The deployed database is separate**, and holds two demo events with generated cover art: the
  design partner's 2027 festival with its real tiers, and an invented Nepalese one. The
  `scripts/demo-*.local.*` helpers load and illustrate them, and are **gitignored** because they
  name the partner (decision 383).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, queue concurrency, three
  unindexed sweeps, an unbuildable image. Got CI green, rewrote the history, deployed. 021, 364-387.
- Made the interface work at small widths: drawers, breadcrumbs, the event page's 19px slide. 359-363.
- Took the ticket-shaped buttons back out, and settled where a button's icon goes. 355-358.
