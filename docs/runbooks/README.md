# Runbooks

Written to be followed by a tired person at 2am, which for a while will be you. Each one starts
with how to tell whether you are in that situation, then what to do, in order.

| Runbook | When |
|---|---|
| [first-deployment.md](first-deployment.md) | Taking Mela live for the first time |
| [domain-setup.md](domain-setup.md) | Putting the apps, the API and email on the real domain |
| [release.md](release.md) | A finished change is pushed and should go live: `pnpm release` |
| [bad-deployment.md](bad-deployment.md) | A deploy broke something and you need it back |
| [database-restore.md](database-restore.md) | Data is wrong or gone |
| [stuck-queue.md](stuck-queue.md) | Jobs are not running: no ticket emails, no publishes |
| [webhook-backlog.md](webhook-backlog.md) | Payments succeed at Stripe but orders do not appear |
| [stripe-outage.md](stripe-outage.md) | Stripe is down or refusing |
| [leaked-secret.md](leaked-secret.md) | A key, token or password got out |
| [on-sale-day.md](on-sale-day.md) | A big on-sale is about to start |
| [deployed-demo-data.md](deployed-demo-data.md) | Before launch only: emptying the live database and filling it with the seed |

Not written yet, because each needs a decision or a person that does not exist: security incident,
personal data breach beyond the 72-hour duty in `database-restore.md`, and event-day support.
Doc 16 tracks them.

## The five things you need in a hurry

| | Where |
|---|---|
| Is the API up? | `curl https://<api host>/health/live` → `{"status":"ok"}` |
| Is everything up? | `curl https://<api host>/health/ready` → database, redis and the worker's heartbeat. 503 when the database or Redis is down |
| What broke? | Sentry, then the host's logs |
| What version is running? | `version` in the readiness reply, which is `RELEASE` |
| Where is the money? | Stripe's dashboard. It is the independent record, and it is never wrong because we are |

## Two rules

**Never change `TICKET_SIGNING_SECRET`.** It signs every ticket and every order link. Changing it
voids every ticket ever issued, and no restore brings them back.

**Stripe is the truth about payments.** When our records and Stripe disagree, Stripe is right and
reconciliation exists to catch up. Never "fix" a payment by editing the database.
