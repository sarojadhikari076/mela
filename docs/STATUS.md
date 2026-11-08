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

**`redis` and `worker` are running on Railway** (decision 385) — the worker's log shows Nest up
with Prisma, Redis and BullMQ, the first Mela process to run anywhere but a laptop. **The `api`
starts and is then killed**: it logs "Nest application successfully started", `/health/ready` never
answers, and Railway stops the container. `PORT` was unset, so Railway did not know the app listens
on 4000 — set now, redeploying. Nothing in its logs errors, which is why this took a while to see.

**The storefront is live** at `mela-web-ivory.vercel.app`; the other two are being deployed the
same way. **Linking a Vercel project does not build it:** `turbo-ignore` compares against the last
successful deployment, there was none, and every commit had been docs-only — so all three were
CANCELED and the domains answered `404 DEPLOYMENT_NOT_FOUND`, which reads as broken rather than as
never built. A `vercel deploy --prod` from the CLI is what broke the deadlock.

**R2 is set up and all 15 required variables are in place** on both services: `mela-uploads` with
CORS and a one-day lifecycle rule, `mela-public` with a managed public domain. The pre-deploy
migration runs, after decision 387 found Railway execs that string as argv, so `cd … && …` could
never work. **The next thing to see is `/health/ready` returning 200** at
`api-production-7f48.up.railway.app`; then the storefront can reach the API, and then the oversell
test against the live stack — 100 buyers, one ticket, exactly one sale.

**Stage 1 cannot sell to a stranger**: Resend delivers only to its own account's address until a
domain is verified, and **no paid checkout has got past "Your details"** — Riverside is seeded
against a Stripe account that does not exist.

**Going public now waits on the name, not on the code.** The history is clean and GitHub has
forgotten the old objects (decision 383). What is left is doc 16's **trademark question** for "Mela"
in classes 35, 41 and 42, which is a solicitor's and marked *before the name is used publicly*.
Decision 020 wants it public; CodeQL stays skipped while it is private, by design.

**The event page's LCP** is the one open engineering question: 3.87s stored, 4.72s over three runs,
against 2.0s — request contention, not JavaScript weight: a 5.2 KB image behind 27 scripts, 112 KB
of fonts, 53 KB of CSS (docs 11, 20). **Doc 16 marks fourteen launch blockers**, all the owner's.

## Local data and test data

- `pnpm db:seed` fills the dev database: two organisations the owner is in, two for the console,
  five role accounts, three Riverside events — full, partial, empty. Doc 19 lists what is in them.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed and takes anything made by hand with it.**
- A stray `test:e2e:dev` run left 4 accounts, 3 `Riverside <digits>` orgs and 1 note (doc 20).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, production booting with
  its controls off, queue concurrency, three unindexed sweeps and an unbuildable API image. Rewrote
  the README, added `LICENSE`, got CI green, and rewrote the history into a fresh repository.
  Decisions 021, 364-383.
- Made the interface work at small widths: full-bleed drawers, room for a close button, breadcrumbs
  off the navbar, and the event page no longer sliding 19px left. Decisions 359 to 363.
- Took the ticket-shaped buttons back out, and settled where a button's icon goes. Decisions 355-358.
