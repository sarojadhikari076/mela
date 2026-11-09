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
**all DNS only**; four hosts on HTTPS. **The old `*.vercel.app` URLs 403** — three trusted origins.

**Mail works**: Resend verified on `mail.melatickets.com`, Cloudflare routing `support@`,
`privacy@`, `dmarc@` to a real inbox; `SUPPORT_EMAIL` set, unblocking the 330 emails. The
storefront renders the domain — **`turbo.json`'s strict env mode** had stripped `LEGAL_*` (389, 390).

**`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`; **don't re-test the DNS**. **Railway
is on the entry plan and its API refuses writes unpredictably** — set secrets by hand (doc 20).

**Stripe is fully configured and proven**: keys, Connect onboarding, a real charge with
`application_fee.created`, both destinations, both secrets, a **test delivery green**. Completion
is **synchronous** via `/checkouts/:id/payment/confirm`; the webhook backstops a closed tab.

**Google sign-in is wired**: the API returns a Google URL with `redirect_uri`
`https://app.melatickets.com/v1/auth/callback/google`, and the button renders. **`API_URL` is the
dashboard origin** — one on the API's host goes cross-site. **The whole buyer loop runs on the
domain**: paid checkout, ticket email, **scan at the door**, mail **read in Gmail**, inbox not spam.

**The oversell gate could not be run at all** and now can: it hardcoded a localhost `ORIGIN` the
API refuses, and a buyer email that hard-bounces. **Next step**: an organiser account on the
deployment with **2FA off** (it signs in with a password alone), then
`BUYERS=100 CAPACITY=1 pnpm load:oversell` against it. Then Outlook and Apple Mail (doc 20).

**Other sessions share this checkout.** Stage explicit paths; `git add -A` swept a peer's
in-progress UI work into commit `deb212a` and pushed it under the wrong message.

**Going public waits on the name** — doc 16's **trademark question** is a solicitor's. **LCP**
misses 2.0s. **Doc 16: 13 blockers.**

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events,
  each full, partial or empty so every screen is seen in each state (19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, taking anything made by hand with it.**
- **The deployed database is separate**, holding two demo events; `scripts/demo-*.local.*` loads them, **gitignored** because they name the design partner (383).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Fixed the owner's UI faults, three of them one HeroUI preset writing alignment and wrapping onto
  the element: centred text, flat chips, a straight rail, 44px taps, better breaks. 391-393.
- Took `melatickets.com` live end to end: DNS, the three apps, Resend, Email Routing, Stripe keys
  and webhooks, Google sign-in, and a build guard. Railway's API certificate is stuck. 388-390.
- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, queue concurrency, three
  unindexed sweeps, an unbuildable image. Got CI green, rewrote the history, deployed. 021, 364-387.
