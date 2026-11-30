# 10. Infrastructure & Operations

## Hosting

| Component | Choice | Why |
|---|---|---|
| Web, dashboard and door | Vercel | Best fit for Next.js features. The door app needs `DOOR_URL` on the API, for CORS and sign-in |
| API and worker | Railway, as Docker containers | Simple, cheap, and portable because they're standard containers |
| PostgreSQL | Neon | Point-in-time restore |
| Redis | Railway Redis | BullMQ polls constantly, which suits a fixed-cost instance |
| Object storage | Cloudflare R2 | No egress fees |
| DNS, WAF, Turnstile | Cloudflare | Free plan is enough to start |
| Email | Resend | Developer-friendly, with templates in code. SPF, DKIM and DMARC on a `mail.` subdomain, verified before the first real sale |

Because the API ships as a Docker image, moving to Fly.io, AWS ECS or another host later is a deployment change, not a rewrite.

Connection pooling needs care. Neon's pooled endpoint runs PgBouncer in transaction mode, so the local stack and the integration tests put PgBouncer in the same mode between the app and Postgres. Interactive transactions, repeated parallel queries and advisory locks all pass there. The app connects through `DATABASE_URL` using the `pg` adapter, and migrations use `DIRECT_DATABASE_URL`, because they can't run through that pooler. Repeat the same tests against Neon when staging exists.

## Estimated monthly cost

These are planning estimates. Confirm against each vendor's pricing during setup.

| Item | Estimate |
|---|---|
| Vercel Pro, because commercial use needs a paid plan | £16 |
| Railway: API, worker, Redis | £15-25 |
| Neon | £15 |
| R2, Resend, Sentry, Grafana, PostHog | £0-5 on free tiers |
| Domain: `melatickets.com`, at Cloudflare Registrar (decision 388). `melatickets.co.uk` waits for launch | About £10 a year, at cost |
| **Total** | **About £45-60** |
| Claude API | Usage based, with a per-organization budget |

## Object storage

Two buckets, with `STORAGE_*` settings pointing at them. `STORAGE_UPLOADS_BUCKET` is private, needs CORS allowing `PUT` from the dashboard's origin, and should have a one-day expiry rule to clear uploads nobody finished. `STORAGE_PUBLIC_BUCKET` is served from `STORAGE_PUBLIC_URL`. Local buckets are created by `pnpm db:seed`, and access rules are in `infra/seaweedfs/s3.json`.

## Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | Docker Compose: Postgres, PgBouncer, Redis, Mailpit, SeaweedFS, Stripe CLI | Seed data |
| Local tests | The same containers, a `mela_e2e` database behind its own PgBouncer on port 6545, Redis database 1 and `mela-e2e-*` buckets | Created and dropped per run |
| Staging | **(Planned, not built.)** Mirrors production, Stripe test mode. Only production accepts a live Stripe key. Today there is one deployed environment, production on Railway and Vercel, released from `main` once CI has passed it | Synthetic data |
| Production | Live | Real data |

Production data never leaves production. A single command, `pnpm dev`, must start everything locally. Local settings live in one `.env` file at the repository root, created from `.env.example`; the browser suite's overrides live in `.env.e2e` beside it, which holds no secrets and is committed. `infra/seaweedfs/s3.json` is mounted read-only and read at boot, so a change to it needs `docker compose -f infra/compose.yaml restart storage`.

## CI/CD

**CI runs on every push to `main` and every pull request, and a push deploys nothing (ADR 0016,
which replaced ADR 0009's CI-off rule when the repository went public).** `ci.yml` runs the same
steps as `pnpm gate` as parallel jobs (check; integration and coverage; the one-connection suite;
builds and the API image; the browser suite in three shards; performance budgets; Gitleaks over
the history), and `CI passed` sums them up. CodeQL runs on pushes, pull requests and weekly.
Nothing in CI needs a secret: every job runs against local containers and provider fakes.

There is one branch, `main`. Pull requests are welcome from outside and run the same CI. Code
reaches production only through the **Release** workflow, dispatched by hand for a finished,
tested flow, or `pnpm release` from a Mac as the break-glass path; both run `scripts/release.mjs`,
which refuses a commit that neither CI nor `pnpm gate` has passed (`runbooks/release.md`).

```mermaid
flowchart LR
  s[Build one slice] --> h[Commit hook: lint, types, boundaries, affected tests]
  h --> c[Commit on main and push]
  c --> ci[CI: the gate's steps in parallel, then CI passed]
  ci --> img[CI's build job publishes the API image, tagged with the commit]
  ci --> q{Feature flow complete and tested?}
  q -->|no| s
  q -->|yes| r[Release workflow, production environment]
  img -.->|by digest| pd
  r --> pd[Railway runs that image as the API, migrations first]
  pd --> wk[Railway runs the same image as the worker]
  pd --> vc[Vercel builds the three frontends from the same commit]
```

`pnpm release` deploys the commit GitHub has, not this machine's files, and the worker and the
frontends together only after the API has succeeded, which is what doc 20's frontend-ahead-of-API outage needed. The API and
the worker run the image CI built and tested for that commit, `ghcr.io/sarojadhikari076/mela-api`
pulled by its digest, so nothing is built at release (decision 1145); the frontends build on
Vercel, since Next.js bakes each environment's public settings in at build time. A staging
environment, with smoke tests against it before the same image reaches production, is
**planned**: none exists, so production is the first place a release runs.

- Every commit is one working vertical slice on `main`.
- Local hooks catch most problems before a push, and CI catches the rest before a release. See doc 11.
- Use feature flags only to hide a pushed feature until it's ready to release.
- Build each image once. CI builds the API image for every commit on main and keeps the first one for a commit; a release deploys it by digest, never by tag (decision 1145).
- Migrations run before the new version rolls out, and must be backward compatible.
- Rollback means redeploying the previous image, which still exists, so nothing is rebuilt. Schema changes stay compatible, so this is safe.

## Containers

- Multi-stage builds, with `turbo prune` for small images.
- One image runs the HTTP process, the worker and the migrations, so the Prisma CLI is a production dependency.
- Run as a non-root user.
- Health endpoints: `/health/live` and `/health/ready`.
- Graceful shutdown: stop new work, finish running requests and jobs. Once the API's server stops listening, each kept-alive connection is closed as soon as its request is done, and live streams end and are refused, so a load balancer or proxy holding connections can't keep the old process up (doc 14, decision 460). The database and Redis close last, once the server has closed and the worker's running jobs have finished (decision 461).
- Set `TRUSTED_PROXIES` for the host, so limits and the audit log see each client's own address: the number of proxies in front of the API (Railway's edge is usually `1`), or their address ranges. Leave it empty with nothing in front. Check it on staging by signing in wrongly from two networks: each gets its own limit (doc 14, decision 279).
- Give the R2 uploads bucket a lifecycle rule that deletes objects after one day. The media sweep removes unfinished uploads itself, and this catches any it misses (doc 14, decision 283).
- The storefront resizes covers with `next/image`, which Vercel runs and bills beyond the plan's allowance. `STORAGE_PUBLIC_URL` must be set at build time, because it decides which images may be resized. Check the allowance, or switch to a Cloudflare image loader (doc 16).
- A new environment's first platform admin: sign up in its dashboard, then run `node dist/grant-platform-role.js <email> ADMIN` in the API image, with `GRANTED_BY` set to your name. It lands in the platform log (doc 14, decision 278).

## Settings each deployed service needs

The API's own list is `apps/api/src/core/config/env.ts`, which fails the boot with every missing
value named rather than failing later on first use. These are the ones a deployment has to set
that local development does not.

| Setting | Where | Note |
|---|---|---|
| `RESEND_API_KEY` | API, worker | Production refuses to boot without it (decision 302). Until the sending domain is verified, Resend delivers only to the account's own address |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | API, worker | Send from a subdomain such as `mail.`, so a bounce can't hurt the main domain's reputation |
| `EMAIL_REPLY_TO` | API, worker | Optional. Unset means replies go to whatever `EMAIL_FROM` accepts (doc 16) |
| `SENTRY_DSN` | API, worker, all three Next apps | Error reporting is off without it. Servers only, by decision 301. Every process passes `errorReportDataCollection()` from `@mela/contracts`, so no body, header, cookie, query string, user or local variable is sent (decision 623) |
| `SENTRY_TRACES_SAMPLE_RATE` | the same | Defaults to 0.1 |
| `RELEASE` | all | The commit the image or deployment was built from, so a report names a version. The API image carries it (decision 1145), so don't set it on `api` or `worker`: a service variable would hide the image's own |
| `TRUSTED_PROXIES` | API | Railway's edge is usually `1`. Unset, every client shares one rate limit |
| `TICKET_SIGNING_KEYS`, `TICKET_SIGNING_KEY_ID` | API and worker | Optional. Ticket keys by id, `k2=<secret>,k1=<secret>`, and the one new tickets take; unset, the one key is `k1`, `TICKET_SIGNING_SECRET` (decision 1060, `runbooks/leaked-secret.md`) |
| `DISCOVERY_CACHE_SECONDS` | API | Optional, 30. How long public listings and searches are kept for everyone; 0 keeps nothing (decision 1062) |
| `EDGE_PROXY_SECRET` | API and all three apps | The same 32+ characters on each. Without it every browser shares the Next host's rate limit (decision 589) |
| `DATABASE_POOL_MAX` | API, worker | Connections each process holds to the pooler. Defaults to 10 |
| `RATE_LIMITS`, `TWO_FACTOR_REQUIRED` | API | On by default. Never set either to `off` in a deployed environment |
| `STORAGE_*` | API, worker, storefront | The storefront bakes `STORAGE_PUBLIC_URL` in at build time |
| `DEMO_MODE` | storefront | `on` while the deployment serves the seeded demo, not real events (decision 781): `robots.txt` disallows everything, the sitemap is empty, every page carries `noindex`, and a slim "Demo — tickets aren't real" line sits above each page. Off unless set to exactly `on`. Read at build time, so redeploy the storefront after changing it. Production keeps it on until the demo data is emptied (runbook `deployed-demo-data.md`) |
| `SALES_WHATSAPP`, `SALES_PHONE` | storefront | Optional. A WhatsApp chat pinned to the organiser and venue pages, and a Call us link beside Talk to us and on `/palaces` (decision 784). International numbers, with or without `+` and spaces |
| `KHALTI_API_URL`, `ESEWA_FORM_URL` | API | A wallet counts as live, and the storefront may claim it, only when its keys are set **and** it points at the provider's production host (`khalti.com`, `epay.esewa.com.np`). On its sandbox it still works in checkout for testing, but `GET /v1/public/capabilities` says it isn't live (decision 780) |

## Operating it from a terminal

Each service has its own CLI, and each runs through `pnpm ops`, which hands it its own keys from
`.env.deploy` and nothing else: not another CLI's, and never that file's `DATABASE_URL` or
`NODE_ENV=production`, even if the calling shell has them (decision 613). They are installed once
per machine, with npm, because Homebrew 5.1.15 refuses macOS 27. Stripe's runs in Docker, the
same image as `pnpm stripe:listen`:

```bash
npm install -g @railway/cli neonctl wrangler vercel resend-cli sentry
```

| Service | CLI, as installed 13 November 2026 | Keys in `.env.deploy` | Knows the project from | For example |
|---|---|---|---|---|
| Railway | `railway` 5.74.0 | `RAILWAY_TOKEN`, a project token for `production`. `RAILWAY_API_TOKEN` is the workspace token, which the CLI refuses | The project token itself | `pnpm ops railway logs --service worker`, `pnpm ops railway variables --service api`, `pnpm ops railway redeploy --service api` |
| Vercel | `vercel` 65.15.0 | `VERCEL_TOKEN` | `.vercel/repo.json`, from `vercel link --repo`; `--cwd apps/web`, `apps/dashboard` or `apps/door` picks the project | `pnpm ops vercel env ls --environment production --cwd apps/web`, `pnpm ops vercel ls --cwd apps/door` |
| Cloudflare | `wrangler` 4.162.0 | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | The account id | `pnpm ops wrangler r2 bucket list` |
| Neon | `neonctl` 9.4.0 | `NEON_API_KEY` | `.neon`, from `neonctl link --no-checks` | `pnpm ops neonctl branches list`, `pnpm ops neonctl branches create --name <name>` |
| Stripe | `stripe/stripe-cli` 1.55.11, in Docker | `STRIPE_API_KEY`, the same test-mode secret key as the deployment and `.env` | The key's account | `pnpm ops stripe events list --limit 5`, `pnpm ops stripe webhook_endpoints list` |
| Resend | `resend` 2.28.1 | `RESEND_API_KEY` | The key's account | `pnpm ops resend emails list`, `pnpm ops resend emails get <id>`, `pnpm ops resend domains list` |
| Sentry | `sentry` 0.49.0 | `SENTRY_AUTH_TOKEN`, a personal token, and `SENTRY_ORG` (`mela-ks`, in the EU region). `SENTRY_CI_TOKEN` is the organisation token, which can only upload releases | `SENTRY_ORG` | `pnpm ops sentry issue list mela-ks/` |

GitHub needs none of this: `gh` signs in once with `gh auth login` and keeps its token in the
keychain.

`.vercel/` and `.neon` are gitignored, so a new machine links again: `pnpm ops vercel link --repo
--yes --scope sarojadhikari076s-projects`, and `pnpm ops neonctl link --no-checks --org-id <org>
--project-id <project> --branch production`. **Always pass `--no-checks` to `neonctl link`:**
without it, it also writes the database's connection string into an env file, which would point a
laptop's `.env` at production. A push still deploys the three frontends through Vercel's Git
integration; the CLIs are for logs, variables, redeploys, branches and storage. `wrangler` has no
DNS commands, so records go through Cloudflare's API with the same token. What each token is
allowed to do, and what is still missing, is in doc 17.

## Observability

Launch needs Sentry and the host's own logs, and nothing more. The table below is the target, not
a release-gate requirement: standing up Loki, Tempo, Prometheus, Grafana and PostHog before the
first sale would be a week of work that tells us nothing we can't see in Sentry and Railway while
there is one organiser. Add each one when a question comes up that it answers.

| Signal | Tool | Detail |
|---|---|---|
| Errors | Sentry | Source maps, release tracking, alert on new issues. What reaches it: a 5xx (`ProblemDetailsFilter`), a job's last failure, including one BullMQ gives up on for stalling (`ReportingWorkerHost`), and every failure code catches and moves past, through `reportProblem` (decision 624). Nothing about a person (decision 623) |
| Logs | Pino to Grafana Loki | Structured JSON, request id, no personal data |
| Traces | OpenTelemetry to Tempo | Request to database to queue, across async work |
| Metrics | Prometheus-format to Grafana | Business and technical metrics |
| Uptime | External checks | Event page, API, checkout |
| Product | PostHog | Funnels, with consent |

### Service level objectives

| SLO | Target |
|---|---|
| Buying availability | 99.9% monthly |
| Checkout API p95 | Under 300ms |
| Ticket email sent after payment | 99% within 60 seconds |
| Outbox delay | p99 under 10 seconds |
| Webhook processing | p99 under 30 seconds |

### Alerts

Alert on symptoms that need a person:

- Payment success rate falls sharply.
- Outbox or webhook backlog is growing.
- Dead-letter queue is not empty.
- Instalment charge job failed or skipped.
- Reconciliation mismatch.
- Error rate or latency SLO is burning.

## Backups and recovery

- Point-in-time recovery, with a 5-minute RPO target.
- Monthly restore drill into a scratch database. An untested backup is not a backup.
- Stripe remains an independent record of payments, and reconciliation can rebuild payment state.

## Runbooks

`docs/runbooks/` holds them, written so a tired person can follow them. Nine exist: first
deployment, domain setup, bad deployment, database restore, stuck queue, webhook backlog, Stripe outage, leaked
secret and a big on-sale day. The database restore one carries the 72-hour ICO duty.

Three are not written, because each needs a decision or a person who does not exist yet: a security
incident, a personal data breach beyond that duty, and event-day support. Doc 16 tracks them.

**`first-deployment.md` and `domain-setup.md` have been followed for real**, and were corrected
on the way through. The other seven are written from the code and each vendor's documentation and
have not been rehearsed.

## On-sale day checklist

1. Scale API and worker up beforehand.
2. Enable the waiting room if needed.
3. Freeze deployments.
4. Warm caches.
5. Watch the dashboard, with a rollback ready.
6. Keep a status page and a support channel available.
