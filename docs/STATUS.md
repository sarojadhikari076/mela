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

**The whole stack is deployed and working**: Neon on PostgreSQL 18.6 with 42 migrations and
`transactions.test.ts` green on its pooled endpoint (384), `api`, `worker` and `redis` all SUCCESS
on Railway with `/health/ready` 200, all three frontends answering and sign-in holding through each
app's own `/v1` proxy, R2 with both buckets, and two demo events rendering. Every trap it cost — an
unset `PORT`, an empty `RELEASE`, an argv pre-deploy command, the cross-site cookie — is written
down in `runbooks/first-deployment.md` and decisions 384 to 387.

## Next step

**`melatickets.com` is bought and half-wired** (decision 388; `.co.uk` waits for launch, the
owner's call). The four hostnames are on the three Vercel projects, `api.melatickets.com` is a
Railway custom domain, `mail.melatickets.com` is a Resend domain in `eu-west-1`. **All ten DNS
records wait on one thing: `CLOUDFLARE_API_TOKEN` is rejected by every Cloudflare endpoint, R2
included** — expired or mistyped, not under-scoped. A `Zone → DNS → Edit` token finishes it; the
records are listed in full atop `runbooks/domain-setup.md` to paste either way.

**Then:** env vars on both hosts, redeploy all five, Resend verification, Email Routing for
`support@`, the proofs, and then the release gate's own: `BUYERS=100 CAPACITY=1 pnpm
load:oversell` against the deployed API, exactly one sale or stop. **Nothing is cut over yet** — `*.vercel.app` still works, and
moving `WEB_URL`, `DASHBOARD_URL` and `DOOR_URL` before DNS resolves breaks CORS and `OriginGuard`
on a working deployment. **Every record is DNS only**, or Vercel, Railway and Resend each fail
differently.

**It is what Stage 1 is blocked on.** Resend delivers only to its own account's address until a
domain is verified, so no stranger can be sold a ticket, and an unset `SUPPORT_EMAIL` means four
platform emails queue a notice and drop it (330). **Still also true: no paid checkout has got past
"Your details"**, because the seeded organisation has no real Stripe account (doc 20).

**Going public still waits on the name.** Owning the domain is not clearance: doc 16's **trademark
question** for "Mela" in classes 35, 41 and 42 is a solicitor's, marked *before the name is used
publicly*. Decision 020 wants the repo public; CodeQL stays skipped while it is private.

**The event page's LCP** is the open engineering question: 3.87s stored, 4.72s over three runs
against 2.0s — contention, not script weight (docs 11, 20). **Doc 16 marks 13 blockers**, all yours.

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events, each
  full, partial or empty so every screen can be seen in each state (doc 19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed and takes anything made by hand with it.**
- **The deployed database is separate**, and holds two demo events with generated cover art: the
  design partner's 2027 festival with its real tiers, and an invented Nepalese one. The
  `scripts/demo-*.local.*` helpers load and illustrate them, and are **gitignored** because they
  name the partner (decision 383).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Chose the domain and wired what a token allows: `melatickets.com`, the runbook, and the three
  defaults that named `mela.co.uk` — someone else's domain — including every error response. 388.
- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, queue concurrency, three
  unindexed sweeps, an unbuildable image. Got CI green, rewrote the history, deployed. 021, 364-387.
- Made the interface work at small widths: drawers, breadcrumbs, the event page's 19px slide. 359-363.
