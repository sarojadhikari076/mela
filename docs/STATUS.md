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

**Mail works**: Resend verified on `mail.melatickets.com`, Cloudflare routing `support@`,
`privacy@` and `dmarc@` to a real inbox. `SUPPORT_EMAIL` is set, unblocking the 330 emails. The
storefront renders the domain everywhere — the cause was **`turbo.json`'s strict env mode**
stripping `LEGAL_*` from every build (389, 390).

**`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`; **don't re-test the DNS**. **Railway
is on the entry plan and its API refuses writes unpredictably** — set secrets by hand (doc 20).

**A paid checkout has run on the deployment** — Connect onboarding done and Stripe shows
`application_fee.created`, so the platform fee works. Completion is **synchronous** via
`/checkouts/:id/payment/confirm`; the webhook is a backstop for a buyer who closes the tab.
**Both webhook secrets are set** on `api`, and a **real Stripe test delivery verified green**, so
the signature path works end to end and the secrets are not swapped. Stripe is now fully
configured: keys, Connect, both destinations, both secrets.

**Google sign-in is wired**: the API returns an `accounts.google.com` URL whose `redirect_uri` is
`https://app.melatickets.com/v1/auth/callback/google`, and the button renders. **`API_URL` is the
dashboard origin, not the Railway host** — the callback is built from it, and one on the API's own
host sets the cookie cross-site. **No consent screen completed yet.**
**The whole buyer loop runs on the domain**: paid checkout, ticket email delivered, and a **scan
at the door**. Mail is **read in Gmail** — right sender, inbox not spam, template intact. **Next
step**: `BUYERS=100 CAPACITY=1 pnpm load:oversell` against the deployment — exactly one sale, or
stop. Then Outlook and Apple Mail, which render differently and are untried (doc 20).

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
