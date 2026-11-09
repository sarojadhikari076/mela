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
serious findings each have a test that fails if they return (364 to 382).

**The code is on GitHub**, `sarojadhikari076/mela`, **private**, history rewritten and the
repository recreated from it, so the partner's name and the career plan are gone from every commit
*and* from GitHub's old objects (383). Gates: `check` 46/46, `build` 16/16, `test:integration` 890,
`test:e2e` 170 and 6.

**The whole stack is deployed and working**: Neon on PostgreSQL 18.6 with 42 migrations (384),
`api`, `worker` and `redis` SUCCESS on Railway with `/health/ready` 200, all three frontends
answering and sign-in holding through each app's own `/v1` proxy, R2, two demo events. Every trap it
cost — an unset `PORT`, an empty `RELEASE`, an argv pre-deploy, the cross-site cookie — is in
`runbooks/first-deployment.md` and decisions 384 to 387.

## Next step

**Mela is live on `melatickets.com`** (decision 388; `.co.uk` waits for launch, the owner's call).
Eleven Cloudflare records, **every one DNS only**; storefront, `www` (308 to apex) and `app.` serve
HTTPS; sign-in works at `app.melatickets.com`. **The old `*.vercel.app` URLs now answer 403
`INVALID_ORIGIN`** — the API trusts exactly `WEB_URL`, `DASHBOARD_URL` and `DOOR_URL`, so that is a
switch, not an overlap.

**Resend is fully verified** on `mail.melatickets.com` (`eu-west-1`, 4 of 4) and both services send
as `tickets@mail.melatickets.com` — the account-address limit that stopped Stage 1 selling to a
stranger is gone, though **no real email has been read** in Gmail, Outlook or Apple Mail.

**`api.melatickets.com` is parked, by the owner's call.** Railway held it at
`VALIDATING_OWNERSHIP` through two creations with the `CNAME` propagated, no CAA and a healthy
deployment. **Do not re-test the DNS** — 25 minutes of polling did. Doc 20 has the elimination list
and the two untried avenues. It blocks nothing: every app proxies `/v1` server-side to Railway's
generated URL, where `API_URL` stays.

**Next step is the owner's**: Cloudflare Email Routing for `support@` and `privacy@`, which needs
an inbox only they can verify, then `SUPPORT_EMAIL` on both Railway services — that unblocks the
four platform emails (330) and the legal pages' addresses. **Then the real proof**: a paid checkout
by a stranger, read in Gmail, Outlook and Apple Mail, and the gate's own `BUYERS=100 CAPACITY=1 pnpm
load:oversell`, exactly one sale or stop. **No paid checkout has got past "Your details"** — the
seeded organisation has no real Stripe account (doc 20).

**Going public waits on the name, not the code**: owning the domain is not clearance, and doc 16's
**trademark question** for "Mela" in classes 35, 41 and 42 is a solicitor's, marked *before the
name is used publicly*. CodeQL stays skipped while the repo is private (020). **The event page's
LCP** misses the 2.0s budget at 4.72s (11, 20). **Doc 16 marks 13 blockers**, all yours.

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events, each
  full, partial or empty so every screen can be seen in each state (doc 19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed and takes anything made by hand with it.**
- **The deployed database is separate**, holding two demo events with generated cover art: the
  design partner's 2027 festival with its real tiers, and an invented Nepalese one. The
  `scripts/demo-*.local.*` helpers load them, **gitignored** because they name the partner (383).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Took `melatickets.com` live: the name, eleven DNS records, the apps, Resend verified, and the
  three defaults that named someone else's domain. Railway's API certificate is stuck. 388.
- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, queue concurrency, three
  unindexed sweeps, an unbuildable image. Got CI green, rewrote the history, deployed. 021, 364-387.
- Made the interface work at small widths: drawers and breadcrumbs. 359-363.
