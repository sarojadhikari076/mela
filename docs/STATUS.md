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

**CI is green on GitHub Actions**, all eight jobs, and again on the recreated repository.
Before it, a pre-launch audit of the codebase — security, performance, accessibility and docs — and
its fixes (decisions 364 to 382).

**Two findings were serious, and both have a test that fails if they return** (decisions 364 and
368): a rate limit's tracker read the session cookie *without verifying it*, so varying it opened a
fresh bucket per request and every limit fell at once; and an organiser's ticket reads checked the
organisation but not the event, so an event manager could pull a PDF of working QR credentials for
an event they do not work and mail the live ticket wherever they liked.

**CI's six faults are fixed and recorded** (decisions 381 and 382). Not one was a product defect,
and every one was invisible on a machine that had already built the repository once.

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

**Two things need the owner before this can go on.** **R2 is not switched on** — Cloudflare answers
"Please enable R2 through the Cloudflare Dashboard", so `STORAGE_ACCESS_KEY_ID` and
`STORAGE_SECRET_ACCESS_KEY` are missing and the API cannot boot without them. And **Sentry needs its
DSN, not an auth token**: an organisation token cannot create a project, by Sentry's own design, so
the project is made by hand. Neon, Railway, Vercel, Resend and Cloudflare's account all answer 200.

**Stage 1 still cannot sell to a stranger**, which is expected, not broken: Resend delivers only to
the account's own address until a domain is verified, and **no paid checkout has ever got past "Your
details"** — Riverside is seeded against `acct_seeded_riverside`, which is not a Stripe account, so
the API answers 409. One test-mode Connect onboarding finally shows the Pay button and the wallets.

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
