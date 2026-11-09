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

**Mela is live on `melatickets.com`** (388; `.co.uk` waits for launch). Eleven Cloudflare records,
**every one DNS only**; all four hosts serve HTTPS. **The old `*.vercel.app` URLs answer 403
`INVALID_ORIGIN`** — the API trusts exactly three origins.

**Mail works end to end**: Resend verified on `mail.melatickets.com`, Cloudflare routing
`support@`, `privacy@` and `dmarc@` to a real inbox, proven by a live send. `SUPPORT_EMAIL` is set,
unblocking the 330 emails. The storefront renders the domain everywhere — three diagnoses, the real
one being **`turbo.json`'s strict env mode** stripping `LEGAL_*` from every build (389, 390).

**`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`. **Do not re-test the DNS** (doc 20);
it blocks nothing. **Railway is on the entry plan**, and **its API token cannot write
credential-shaped values** — set every secret by hand and read it back (doc 20).

**Stripe is half-wired.** Both services have test keys and the dashboard offers **Connect
Stripe**. Both webhook destinations exist, for the six events the processor handles. **Their
signing secrets are create-time only**, so `STRIPE_WEBHOOK_SECRET` and
`STRIPE_ACCOUNT_WEBHOOK_SECRET` must be revealed in Stripe and pasted on **`api`** alone (doc 20).

**Google sign-in is wired and the API agrees**: it returns an `accounts.google.com` URL whose
`redirect_uri` is `https://app.melatickets.com/v1/auth/callback/google`. **`API_URL` on the api is
the dashboard origin, not the Railway host** — Better Auth builds the callback from it, and a
callback on the API's own host would set the cookie cross-site. Password sign-in still answers 401
on both hosts, same as before the change. **Nobody has completed a Google consent screen yet.**
**Next step**: paste those two, run Connect onboarding, then **a paid checkout by a stranger** on
`4242 4242 4242 4242`, the ticket email read in Gmail, Outlook and Apple Mail, then
`BUYERS=100 CAPACITY=1 pnpm load:oversell`. **Nothing past "Your details" has run here.**

**Going public waits on the name** — doc 16's **trademark question** is a solicitor's. **LCP**
misses 2.0s at 4.72s. **Doc 16: 13 blockers.**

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
