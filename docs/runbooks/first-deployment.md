# First deployment

The release gate in doc 12, in the order that works. Everything here is done once.

Nothing in this file has ever been run. It is written from the code, the Dockerfile and each
vendor's documentation, so expect to correct it as you go — and please correct it as you go.

## Before you start: the things only you can do

| | Why it blocks |
|---|---|
| A domain | Resend will not deliver to anyone but you until a domain is verified, so a real buyer gets no ticket. Cookies cannot span subdomains. Apple sign-in and wallets need HTTPS on a registered domain. **`domain-setup.md` is that job, start to finish** |
| A decision on the trading entity | A UK trading website must name it, and the legal pages show nothing until `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` are set |
| Accounts: GitHub, Vercel, Railway, Neon, Cloudflare, Resend, Sentry, Stripe | Each step below needs one |
| A password manager entry for every secret below | `TICKET_SIGNING_SECRET` especially: lose it and every ticket is void |

## 1. The repository

```bash
gh repo create mela --private --source=. --remote=origin
git push -u origin main
```

Private until the licence is decided (doc 14, decision 021). Decide which docs stay out of a public
repository before making it public — doc 16 has that open question, and pricing and partner details
are the obvious candidates.

Watch the first CI run. It has never run anywhere: expect to fix it rather than to watch it pass.
CodeQL does nothing until the repository is public, by design.

## 2. The database

Create a Neon project **on PostgreSQL 18 if it is offered**. If only 17 is, that is fine and already
accounted for: `pnpm check:migrations` keeps every migration inside PostgreSQL 17's vocabulary, and
doc 16 asks you to record which version you got.

Two connection strings:

- `DATABASE_URL` — the **pooled** endpoint. The app connects through it, and local PgBouncer in
  transaction mode exists to be the same thing.
- `DIRECT_DATABASE_URL` — the direct endpoint. Migrations cannot run through the pooler.

Then prove it, which the release gate asks for. Migrate Neon first: the test needs a schema, and
the integration suite only ever migrates the containers it starts itself.

```bash
DIRECT_DATABASE_URL=<neon direct> pnpm --filter @mela/db migrate:deploy
```

```bash
TARGET_DATABASE_URL=<neon pooled> pnpm --filter @mela/api exec vitest run --project integration test/transactions.test.ts
```

**`TARGET_DATABASE_URL`, not `DATABASE_URL`.** `test/support/env.ts` assigns `DATABASE_URL` from the
container it started, so the command this file used to give here tested a local container and
passed, whatever was passed in — a gate that could not fail (decision 384).

That file is the one that proves interactive transactions, parallel queries and advisory locks
behave behind a transaction-mode pooler. If it fails on Neon, stop and fix it before anything else:
every sale depends on it.

## 3. Redis

**Done.** One `REDIS_URL` for the API and the worker. BullMQ polls constantly, which is why this is
a fixed-cost instance and not a per-request one.

Not Railway's Redis template: a plain `redis:8.10-alpine` service with an explicit start command, so
`noeviction` and persistence are written down rather than inherited (decision 385). A volume on
`/data`, `sleepApplication` off, restart always. **After changing a service's configuration, redeploy
it** — `serviceInstanceUpdate` alone leaves the old container running, and the only way to know
which configuration is live is the startup log.

## 4. Object storage

**Mostly done.** Two Cloudflare R2 buckets, both created in `weur`: `mela-uploads` with the CORS
rule and the one-day lifecycle rule, and `mela-public` with its managed public domain switched on,
which is where `STORAGE_PUBLIC_URL` comes from. **R2 has to be switched on in the dashboard first** —
until it is, the API refuses to create a bucket or a token at all.

What is still missing is the token's two keys. R2 derives them from a Cloudflare API token — the
access key is the token's id, the secret is the SHA-256 of its value — but **that was not verifiable
from the development machine**, because this network cannot reach `*.r2.cloudflarestorage.com` even
with curl, while `api.cloudflare.com` answers normally. So make a purpose-built R2 API token in the
dashboard instead: it is scoped to R2 rather than the whole account, and it is the documented path.

| Bucket | Access | Rules |
|---|---|---|
| `mela-uploads` (`STORAGE_UPLOADS_BUCKET`) | Private | CORS allowing `PUT` from the dashboard's origin, `https://mela-dashboard-nine.vercel.app`. A lifecycle rule deleting objects after one day |
| `mela-public` (`STORAGE_PUBLIC_BUCKET`) | Public, served at `STORAGE_PUBLIC_URL` | None |

`STORAGE_ENDPOINT` is `https://<account id>.r2.cloudflarestorage.com` and `STORAGE_REGION` is
`auto`; both are settled already. So the only three values still to come from here are
`STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` — the R2 API token's own pair, shown once — and
the public bucket's URL. They are the last of the API's required variables.

`STORAGE_PUBLIC_URL` is baked into the storefront at **build time**, because it decides which image
hosts Next.js may resize. Set it in Vercel before the first build, not after.

Then prove image upload, which the release gate asks for: upload a cover from the dashboard, check
a wrong size and a wrong type are both refused, check the uploads bucket is not publicly readable,
and check the API image can run `sharp` (it has never been rebuilt with it).

## 5. The API and the worker

Two Railway services from the same image, built from `infra/docker/api.Dockerfile`:

| Service | Start command |
|---|---|
| api | `node dist/main-http.js` (the image's default) |
| worker | `node dist/main-worker.js` |

Set the **pre-deploy command** on the api service only, so migrations run once before the new
version rolls out:

```bash
/repo/packages/db/node_modules/.bin/prisma migrate deploy --config /repo/packages/db/prisma.config.ts
```

**No `cd`, no `&&`, and that is not a style choice.** Railway splits this string into arguments and
executes it directly; there is no shell, so a shell builtin or operator simply fails. The earlier
`cd … && …` form killed every deployment in the pre-deploy step **with no logs at all**, while the
same command ran perfectly inside the image. A bare `echo` reached `DEPLOYING`, which is what proved
it was the shell and not the command (decision 387).

The image declares a Docker `HEALTHCHECK` on `/health/live`, which Railway ignores in favour of the
service's own path (below). The **worker** runs the same image with no HTTP port, so anywhere a host
reads the image's check, start the worker with it off (`--no-healthcheck`).

Settings that matter and are easy to miss:

- `TRUSTED_PROXIES=1` — Railway's edge is one hop. Leave it unset and every client in the world
  shares one rate limit, including the sign-in limit.
- `EDGE_PROXY_SECRET` — 32 or more random characters, **the same value on the API and on all three
  Vercel projects**. The browser calls a Next app, which proxies `/v1` on, so without it every
  buyer reaches the API from Vercel's addresses and shares one rate limit (decision 589). Prove it
  as step 12 does: `checkout.client_address` from two networks must differ.
- **`PORT`** — set it to `4000`, the same as `API_PORT`. Without it the api starts perfectly, logs
  `Nest application successfully started`, and Railway kills the container anyway because its health
  check never finds the port. Nothing in the logs says so: you get a clean startup, then `Stopping
  Container`. This is the single most confusing failure in this runbook.
- `RATE_LIMITS` and `TWO_FACTOR_REQUIRED` — leave both unset. They default to on. Never set either
  to `off` anywhere that is not a laptop.
- `RESEND_API_KEY` — production refuses to boot without it.
- `RELEASE` — the commit SHA, and **`${{RAILWAY_GIT_COMMIT_SHA}}` resolved to nothing** on a
  deployment triggered through the API: no `RAILWAY_GIT_*` variable existed on the service at
  all, and `/health/ready` duly reported `"version": ""`. Set it to the SHA explicitly, or check
  the reference again after the first deployment that a push triggers.
- Health check path `/health/ready` on the api service. It answers 503 when the database or Redis is
  down, and reports the worker's heartbeat without taking the API out of rotation, because the API
  can still sell tickets while the worker restarts.

On both services, under Settings → Source, connect `main` to production with auto-deploy on, and
turn on "Wait for CI" so a push that fails CI does not deploy. Wait for CI needs Railway's updated
GitHub permissions accepted. **Check this link again whenever an API change seems not to land**:
it dropped once with no error and no skipped deployment, and nothing deployed for two days (doc 20).

The full list of settings is in doc 10, and `apps/api/src/core/config/env.ts` is the authority: a
missing one fails the boot with every problem named, rather than failing later on first use.

## 6. The three Next.js apps

Three Vercel projects from the same repository, each with its own root directory. Each app's
`vercel.json` already holds the install command, the build command and the ignore step, so the only
things to set are the root directory and the environment variables.

| Project | Root directory | Needs |
|---|---|---|
| web (storefront) | `apps/web` | `API_URL`, `WEB_URL`, `DASHBOARD_URL`, `STORAGE_PUBLIC_URL`, `LEGAL_*`, `TURNSTILE_SITE_KEY`, `SENTRY_DSN` |
| dashboard | `apps/dashboard` | `API_URL`, `WEB_URL`, `DOOR_URL`, **`STORAGE_PUBLIC_URL`**, **`STORAGE_ENDPOINT`**, `SENTRY_DSN` |
| door | `apps/door` | `API_URL`, `DOOR_URL`, `SENTRY_DSN` |

**The dashboard needs both storage variables, and the symptoms are not obvious.** `src/proxy.ts`
builds the Content Security Policy from them: `STORAGE_PUBLIC_URL` goes into `img-src`, so without
it **every event cover is blocked by the browser while the storefront shows the same image
perfectly**; `STORAGE_ENDPOINT` goes into `connect-src`, so without it an image upload fails,
because uploads go straight from the browser to storage. Neither produces a server error — the
image is simply absent and the console says CSP.

**Each app's policy asks the browser to upgrade insecure requests only when the app's own address
is HTTPS** (decision 424): `WEB_URL` on the storefront, `DOOR_URL` on the door app, and the
request's own scheme on the dashboard. A door project without `DOOR_URL` still works; its policy
just leaves the upgrade out, which costs nothing while every request it makes is to itself.

A quicker way to find the next one: compare `grep -rhoE "process\.env\.[A-Z_]+" apps/<app>/src`
against the project's variables. That is how `WEB_URL` and `DOOR_URL` turned up missing on the
dashboard, where they fill the links to an event's public page, the door app, and the platform
console's links out to the storefront — all of which were rendering empty.

**`API_URL` is the only one to set.** Each app's `next.config.ts` reads it at build time and proxies
`/v1` to it, so the browser only ever calls the app's own origin. Do **not** set
`NEXT_PUBLIC_API_URL` by hand: it is set to an empty string on purpose, and pointing it at the API
would send the browser straight there and break the session cookie again.

**Since decision 614 there is no ignore step**, because nothing deploys on push: each `vercel.json`
sets `"git": { "deploymentEnabled": false }` and `pnpm release` deploys by hand. When automatic
deploys come back (`runbooks/release.md`), so does this paragraph's rule.

**The ignore step builds whenever it cannot tell.** Each `vercel.json` sets `ignoreCommand: npx
turbo-ignore`, with no `--fallback`. `turbo-ignore` compares against the last *successful*
deployment; when it cannot find that commit it builds. It used to fall back to `HEAD^1`, and that
skipped real work twice: on the first deployment, when there was nothing to compare against, and on
13 November 2026, when 68 commits were pushed at once. Vercel's clone is shallow, the last deployed
commit was not in it, the fallback compared the final commit with the one before, that commit
changed only docs, and all three builds were **CANCELED** — from the push and again from Create
Deployment in the dashboard, which runs the same step. A cancelled build leaves the old site up, or
`404 DEPLOYMENT_NOT_FOUND` on a project never built.

`vercel --force` does **not** help: that flag drops the build cache, not the ignore step. Pass a
one-deployment override instead — `projectSettings: { commandForIgnoringBuildStep: "exit 1" }` on
`POST /v13/deployments` — or let the first commit that touches each app do it naturally. Linking a
project is not a deployment, and **the only proof is the production URL answering 200**.

`STORAGE_PUBLIC_URL` must be on the storefront project **before** that first build, for the reason
above: it decides which image hosts Next.js may resize, and it is read at build time, not run time.

Turn on Vercel's Git integration check so a failing CI run blocks promotion to production.

Then set the API's own `WEB_URL`, `DASHBOARD_URL` and `DOOR_URL` to the three real addresses. The
API uses them for CORS, for sign-in redirects, and for every link in every email.

## 7. Email

In Resend: verify the sending domain, and send from a subdomain such as `mail.yourdomain`, so a
bounce cannot hurt the main domain's reputation. Add SPF, DKIM and DMARC exactly as Resend gives
them. **`domain-setup.md` step 5 has the records and the traps**, including DMARC, which Resend
does not generate for you.

**Set `EMAIL_FROM`.** It defaults to `hello@mela.local`, which can never deliver, so production now
refuses to boot on a reserved domain rather than failing later at Resend (decision 386). Before a
domain exists, `onboarding@resend.dev` is Resend's own sender and reaches the account's own address
— enough to see the emails, and not enough to sell to anyone.

Then send one of each email to a real inbox and read it in Gmail, Outlook and Apple Mail. None of
them has ever been tried (doc 20), and they render differently.

## 8. Stripe

Switch to live mode and set `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY`. The env schema
refuses a live key anywhere but production, on purpose.

Two webhook endpoints, each with its own secret:

| Endpoint | Events | Secret |
|---|---|---|
| Payments | `payment_intent.succeeded`, `charge.refunded`, `refund.*` | `STRIPE_WEBHOOK_SECRET` |
| Connect / accounts | `v2.core.account[configuration.merchant].updated`, `v2.core.account.closed`, `account.application.deauthorized` | `STRIPE_ACCOUNT_WEBHOOK_SECRET` |

The refund and disconnect events are the ones doc 20 flags as needing configuring at the gate. A
missed webhook is not a lost sale — reconciliation finds it within 15 minutes — but it is slow, and
the buyer is waiting.

## 9. Error reporting

One Sentry project, its DSN set on all five services. Only the servers report (decision 301), so a
buyer's own JavaScript error is invisible; that is a known gap, not a misconfiguration.

Then prove it: cause a 500 on staging and watch it arrive. An alert rule on new issues is what turns
a missed webhook from a log line into something you hear about.

## 10. The first platform admin

Sign up in the deployed dashboard, then, in the api service's shell:

```bash
GRANTED_BY="your name" node dist/grant-platform-role.js you@yourdomain ADMIN
```

It writes a platform log entry naming the operator. There is no other way in, by design.

## 11. The proofs the gate asks for

- [x] `test/transactions.test.ts` passes against Neon's pooled endpoint (step 2) — 5 of 5 on PostgreSQL 18.6, `aws-eu-west-2`, verified from the rows it left rather than its exit code (decision 384)
- [ ] The oversell test passes against the deployed stack: `BUYERS=100 CAPACITY=1 pnpm load:oversell`
      pointed at the deployed API. Exactly one sale, or stop
- [ ] Image upload on R2 behaves (step 4)
- [ ] A push to `main` deploys on its own. Off on purpose since 13 November 2026 (decision 614, kept by ADR 0016): a release is a separate step
- [ ] A stranger can buy a ticket on the live URL and gets the email

## 12. Before the first real sale

- [ ] Two phones on different networks each get their own sign-in rate limit, which proves
      `TRUSTED_PROXIES`
- [ ] The buyer's path has HTTPS end to end, so the wallet buttons can appear
- [ ] You have read the legal pages and set `LEGAL_ENTITY_*`
- [ ] A refund works, end to end, with real money
- [ ] You know how to roll back ([bad-deployment.md](bad-deployment.md))
