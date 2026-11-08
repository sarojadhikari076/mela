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

**CI is green on GitHub Actions**, all eight jobs, and again on the recreated repository. Its six
faults were every one environmental rather than a product defect (decisions 381, 382). Before that,
a pre-launch audit of the codebase: security, performance, accessibility, docs (364 to 382).

**Two findings were serious, and both have a test that fails if they return** (decisions 364 and
368): a rate limit's tracker read the session cookie *without verifying it*, so every limit fell at
once; and an organiser's ticket reads checked the organisation but not the event, so a manager could
pull working QR credentials for an event they do not work.

**The code is on GitHub**, `sarojadhikari076/mela`, **private**. **The history is rewritten and the
repository recreated from it**, so the partner's name and the career plan are gone from every commit
*and* from GitHub's old objects, which 404 now (decision 383). Green locally too: `pnpm test:e2e`
170 dashboard and 6 door, plus lint, types, boundaries, migrations and the ratchet; the last full
`pnpm check` was 46/46, `pnpm build` 16/16, `pnpm test:integration` 885.

## Next step

**Neon is done and proven** (decision 384): `meladb` on **PostgreSQL 18.6** in `aws-eu-west-2`, 42
migrations applied, and `transactions.test.ts` green on its pooled endpoint — 5 of 5, checked from
the rows it left rather than from its exit code, because the harness overwrote the database that
command named. It is on Neon's **free** plan; doc 10 budgets £15 for a paid one.

**Five things need the owner**, all in doc 17. **Railway's token is not authorized** — Bearer and
`Project-Access-Token` both refuse it, and Railway's docs say that is the whole set, so remake it.
**Vercel's GitHub App cannot see the repository**, so the projects exist but are unlinked. **Vercel
is on the Hobby plan**, which doc 10 says commercial use may not use. **R2 is not switched on**, so
its two keys are missing and the API cannot boot. **Sentry needs its DSN**, not a token.

**Vercel is scaffolded:** `mela-web`, `mela-dashboard`, `mela-door`, root directories set, at
`mela-web-ivory`, `mela-dashboard-nine` and `mela-door` on `vercel.app` — which are the API's
`WEB_URL`, `DASHBOARD_URL` and `DOOR_URL`, already in `.env.deploy`.

**Stage 1 cannot sell to a stranger**, which is expected: Resend delivers only to the account's own
address until a domain is verified, and **no paid checkout has ever got past "Your details"** —
Riverside is seeded against a Stripe account that does not exist, so the API answers 409.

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
