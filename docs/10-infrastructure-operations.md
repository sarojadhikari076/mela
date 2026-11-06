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
| Email | Resend | Developer-friendly, with templates in code |

Because the API ships as a Docker image, moving to Fly.io, AWS ECS or another host later is a deployment change, not a rewrite.

Connection pooling needs care. Neon's pooled endpoint runs PgBouncer in transaction mode, so the local stack and the integration tests put PgBouncer in the same mode between the app and Postgres. Interactive transactions, repeated parallel queries and advisory locks all pass there. The app connects through `DATABASE_URL` using the `pg` adapter, and migrations use `DIRECT_DATABASE_URL`, because they can't run through that pooler. Repeat the same tests against Neon when staging exists.

## Estimated monthly cost

These are planning estimates. Confirm against each vendor's pricing during setup.

| Item | Estimate |
|---|---|
| Vercel Pro, because commercial use needs a paid plan | £16 |
| Railway: API, worker, Redis | £15-25 |
| Neon | £15 |
| Domain, R2, Resend, Sentry, Grafana, PostHog | £0-5 on free tiers |
| **Total** | **About £45-60** |
| Claude API | Usage based, with a per-organization budget |

## Object storage

Two buckets, with `STORAGE_*` settings pointing at them. `STORAGE_UPLOADS_BUCKET` is private, needs CORS allowing `PUT` from the dashboard's origin, and should have a one-day expiry rule to clear uploads nobody finished. `STORAGE_PUBLIC_BUCKET` is served from `STORAGE_PUBLIC_URL`. Local buckets are created by `pnpm db:seed`, and access rules are in `infra/seaweedfs/s3.json`.

## Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | Docker Compose: Postgres, PgBouncer, Redis, Mailpit, SeaweedFS, Stripe CLI | Seed data |
| Local tests | The same containers, a `ticketpulse_e2e` database behind its own PgBouncer on port 6545, Redis database 1 and `ticketpulse-e2e-*` buckets | Created and dropped per run |
| Staging | Mirrors production, Stripe test mode. Only production accepts a live Stripe key | Synthetic data |
| Production | Live | Real data |

Production data never leaves production. A single command, `pnpm dev`, must start everything locally. Local settings live in one `.env` file at the repository root, created from `.env.example`; the browser suite's overrides live in `.env.e2e` beside it, which holds no secrets and is committed. `infra/seaweedfs/s3.json` is mounted read-only and read at boot, so a change to it needs `docker compose -f infra/compose.yaml restart storage`.

## CI/CD

Nothing in this section runs until the release gate in doc 12. Until then, the local hook and the checks before each owner test do this job.

There is one branch, `main`, and no pull requests or preview environments. Checks run locally on every commit, and GitHub Actions runs the full suite on every push. CodeQL needs a public repository on the free plan, so it starts working when the repository goes public.

Commits stay on the local machine until a whole feature flow is complete and the owner has tested it.

```mermaid
flowchart LR
  s[Build one slice] --> h[Local hook: lint, types, boundaries, affected tests]
  h --> c[Commit locally on main]
  c --> q{Feature flow complete?}
  q -->|no| s
  q -->|yes| v[Owner tests and inspects]
  v --> p[Push main]
  p --> ci[CI: all tests, Playwright, security scans]
  ci --> st[Deploy staging, run migrations]
  st --> sm[Smoke tests]
  sm --> pd[Promote to production by hand]
```

- Every commit is one working vertical slice on `main`.
- With no PR gate, local hooks and a review before pushing do that job. See doc 11.
- Use feature flags only to hide a pushed feature until it's ready to release.
- Build each image once, and promote the same image.
- Migrations run before the new version rolls out, and must be backward compatible.
- Rollback means redeploying the previous image. Schema changes stay compatible, so this is safe.

## Containers

- Multi-stage builds, with `turbo prune` for small images.
- One image runs the HTTP process, the worker and the migrations, so the Prisma CLI is a production dependency.
- Run as a non-root user.
- Health endpoints: `/health/live` and `/health/ready`.
- Graceful shutdown: stop new work, finish running requests and jobs.
- Set `TRUSTED_PROXIES` for the host, so limits and the audit log see each client's own address: the number of proxies in front of the API (Railway's edge is usually `1`), or their address ranges. Leave it empty with nothing in front. Check it on staging by signing in wrongly from two networks: each gets its own limit (doc 14, decision 279).
- Give the R2 uploads bucket a lifecycle rule that deletes objects after one day. The media sweep removes unfinished uploads itself, and this catches any it misses (doc 14, decision 283).
- The storefront resizes covers with `next/image`, which Vercel runs and bills beyond the plan's allowance. `STORAGE_PUBLIC_URL` must be set at build time, because it decides which images may be resized. Check the allowance, or switch to a Cloudflare image loader (doc 16).
- A new environment's first platform admin: sign up in its dashboard, then run `node dist/grant-platform-role.js <email> ADMIN` in the API image, with `GRANTED_BY` set to your name. It lands in the platform log (doc 14, decision 278).

## Observability

| Signal | Tool | Detail |
|---|---|---|
| Errors | Sentry | Source maps, release tracking, alert on new issues |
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

Create these in `docs/runbooks/`, written so a tired person can follow them:

Stripe outage, database restore, stuck queue, webhook backlog, bad deployment, leaked secret, security incident, personal data breach, big on-sale day, event-day support.

## On-sale day checklist

1. Scale API and worker up beforehand.
2. Enable the waiting room if needed.
3. Freeze deployments.
4. Warm caches.
5. Watch the dashboard, with a rollback ready.
6. Keep a status page and a support channel available.
