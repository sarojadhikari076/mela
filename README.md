# Mela

Software for the way Nepal celebrates: tickets for public events, and bookings for the party
palaces where families hold their weddings, bratabandhas and pujas. One multi-tenant platform with
three web apps and two native apps, designed, built and run by one engineer.

[![CI](https://github.com/sarojadhikari076/mela/actions/workflows/ci.yml/badge.svg)](https://github.com/sarojadhikari076/mela/actions/workflows/ci.yml)
[![Licence: AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-blue)](LICENSE)

[**Live demo**](https://melatickets.com) · [The hard parts](#the-hard-parts) ·
[Architecture](#architecture) · [Decisions](#decisions) · [Run it locally](#running-it-locally)

<p>
  <img src="docs/images/dashboard.png" width="100%"
    alt="The organiser's dashboard: revenue, orders and tickets sold over the last 30 days, what needs attention, and sales by day">
</p>
<p>
  <img src="docs/images/storefront.png" width="49%"
    alt="The storefront's home page, with search and a featured event in Bhaktapur">
  <img src="docs/images/palace-calendar.png" width="49%"
    alt="A party palace's calendar for Mangsir 2083, each hall's morning, day and evening, with the auspicious saait days marked">
</p>

<sub>The organiser's dashboard; the storefront; a party palace's calendar, in the Nepali calendar
with its saait days. All from the seeded demo data that <code>pnpm dev</code> starts with.</sub>

## What it does

| Product             | Who it's for                                                                     | Where it stands                                                                                             |
| ------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ticketing**       | Organisers of concerts, festivals and community events in Nepal and the diaspora | Built. Stripe Connect for UK and diaspora events; Khalti and eSewa built and waiting on a Nepal company     |
| **Palace bookings** | Nepal's party palaces and banquet halls, which run on paper diaries today        | Built. Halls, the saait calendar, holds, quotes, cashier receipts and the forward book                      |
| **Functions**       | Families planning a wedding or a bratabandha, and the local vendors they hire    | The family's planner is built. The vendor marketplace is next ([Phase K](docs/12-roadmap-delivery-plan.md)) |

Two Expo apps share the same API: **Mela Business** for palace staff, organisers, the door and the
box office, and **Mela** for buyers, families and their guests. Both keep working without signal
where it matters, for tickets on a phone and for scanning at the door.

> **Where it stands.** Deployed at [melatickets.com](https://melatickets.com) with demo data,
> ahead of the first palace pilots. No real payment has been taken yet: payments are proved in
> test mode, on the deployment, and by integration tests against provider fakes.
> [`docs/20-known-problems.md`](docs/20-known-problems.md) lists what isn't finished.

<!-- facts:start (pnpm docs:facts writes this block) -->

|               |                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stack**     | TypeScript · NestJS 11 · Next.js 16 · Expo with HeroUI Native · PostgreSQL 18 + Prisma 7 · Redis + BullMQ · Stripe Connect, Khalti, eSewa · Better Auth |
| **Shape**     | 3 Next.js apps, 2 Expo apps and 1 API (HTTP and worker) in a pnpm + Turborepo monorepo · 37 API modules · 108 tables · 401 API operations               |
| **Tested by** | 410 unit and component spec files · 151 integration suites against real Postgres, PgBouncer and Redis · 75 browser specs                                |
| **Decisions** | [16 ADRs](docs/adr) for the load-bearing ones, and [every decision](docs/14-decision-log.md) with the option rejected and why                           |
| **Licence**   | [AGPL-3.0](LICENSE)                                                                                                                                     |

<!-- facts:end -->

## The hard parts

Each is a rule the product can't break, with the code that enforces it and the test that proves it.

### The last ticket can only be sold once

Capacity is never checked and then written. Each reservation is one conditional `UPDATE` that
keeps the invariant inside the statement, and a `CHECK` constraint is the final guard, so even a
bug in the application can't oversell.

```sql
-- packages/db/prisma/migrations/20261031171032_ticket_types_and_pools/migration.sql
ALTER TABLE "inventory_pool"
  ADD CONSTRAINT "pool_not_oversold" CHECK ("held" + "sold" <= "capacity");
```

Pools are locked in id order, so two baskets touching the same pools can't deadlock, and the
expiry sweep uses `FOR UPDATE SKIP LOCKED` against a partial index. `pnpm load:oversell` sends 100
concurrent buyers at one ticket with k6 and checks the database holds exactly one sale.

[`holds.repository.ts`](apps/api/src/modules/inventory/infrastructure/holds.repository.ts) ·
[`checkout.test.ts`](apps/api/test/checkout.test.ts) · [ADR 0002](docs/adr/0002-inventory-in-the-database.md)

### One organiser never sees another's data

Tenancy is enforced in three independent places, so no single mistake exposes a tenant:

- **The schema.** Child rows carry a composite foreign key to `(id, organization_id)`, so a row
  can't reference a parent in another organisation.
- **The client.** A Prisma `$extends` adds the organisation, and for event-scoped staff the events
  they're assigned to, to every query. It fails closed: an unknown model or operation throws
  instead of running unscoped.
- **The tests.** [`authorization.test.ts`](apps/api/test/authorization.test.ts) walks the live
  route table, asserts every controller method declares a policy, and derives tenant-isolation
  cases from the OpenAPI paths, so a new endpoint is covered the day it's added.

[`tenant-prisma.service.ts`](apps/api/src/core/tenancy/tenant-prisma.service.ts) ·
[ADR 0003](docs/adr/0003-tenancy.md)

### Money is integers, and the server owns every price

Amounts are integers in minor units with a currency. The client sends ticket ids and quantities,
never a price; the server recomputes the total at payment time and compares it with Stripe's own
figure before accepting anything. Fees, discounts and VAT are pure functions with property tests.

Replay safety is a unique index, not a lookup: a webhook event is inserted against
`(provider, event_id)`, and the handler acts only on a row it actually created, so a duplicate
delivery does nothing even under a race. Every Stripe call carries an idempotency key, and a
reconciliation job catches whatever a missed webhook left behind.

[`packages/pricing`](packages/pricing) ·
[`checkout-completion.service.ts`](apps/api/src/modules/checkout/application/checkout-completion.service.ts) ·
[ADR 0005](docs/adr/0005-money.md)

### A ticket can't be forged, and the door works without signal

Each event's signing key is derived with HKDF from one secret and never stored, so a copy of the
database can't mint tickets. Verification derives the key from the ticket's own event and requires
the signature to match that ticket's id, so swapping an id fails. The scanner keeps admitting
people offline, then syncs and flags anyone let in at two doors, decided by a unique index.

[`ticket-credential.ts`](apps/api/src/modules/ticketing/domain/ticket-credential.ts) ·
[`apps/door`](apps/door) · [ADR 0006](docs/adr/0006-ticket-credentials.md)

### A palace can't book one hall twice, even when its halls combine

A palace's Grand Hall is often its two smaller halls opened into one, so booking the Grand Hall has
to block both, and either has to block it. A booking is written as time ranges per physical hall
part, and a GiST exclusion constraint refuses two active blocks that overlap, so two managers
holding the same auspicious date from two phones can't both win. Receipts are numbered without gaps
per fiscal year, as Nepal's tax rules expect.

[`bookings`](apps/api/src/modules/bookings) · [`docs/22-party-palaces.md`](docs/22-party-palaces.md)

## Architecture

```mermaid
flowchart TB
  takers([Buyers, families and guests]):::person
  providers([Organisers and palace staff]):::person
  door_staff([Door and box office]):::person

  takers --> web["web<br/>storefront and /me"]
  takers --> mela["Mela<br/>Expo app"]
  providers --> dash["dashboard<br/>and the platform console"]
  providers --> business["Mela Business<br/>Expo app"]
  door_staff --> door["door<br/>installable scanner"]
  door_staff --> business

  web --> api
  mela --> api
  dash --> api
  business --> api
  door --> api

  subgraph one["One codebase, two processes"]
    api["api: HTTP<br/>NestJS modules"]
    worker["api: worker<br/>jobs and schedules"]
  end

  api -- "writes events in<br/>the same transaction" --> pg[(PostgreSQL)]
  api --> redis[(Redis)]
  redis -- "outbox relay" --> worker
  worker --> pg
  worker --> providers_out[Stripe, Khalti, eSewa]
  worker --> notify[Email, SMS and push]
  api <--> providers_out
  api --> r2[(Object storage)]

  classDef person fill:#1f2937,stroke:#9ca3af,color:#f9fafb
```

The API is a **modular monolith**: NestJS modules with enforced boundaries, run from one image as
an HTTP process and a worker, so what was tested is what runs. A write publishes its side effects to
a **transactional outbox** in the same transaction, and the worker relays them, so a sale and the
email about it can't disagree.

Module boundaries are tested, not just agreed:
[`module-tables.spec.ts`](apps/api/src/module-tables.spec.ts) asserts that each module touches only
its own tables, lists every exception with its reason, and fails when an exception outlives the
code that needed it. Package dependencies are checked the same way with dependency-cruiser.

[`docs/05-system-architecture.md`](docs/05-system-architecture.md) ·
[`docs/07-critical-flows.md`](docs/07-critical-flows.md)

## Decisions

The load-bearing decisions are [ADRs](docs/adr), each with its context and consequences. Smaller
ones go in the [decision log](docs/14-decision-log.md) with the option rejected and why; code
comments cite its numbers, so the reason for a line is one lookup away.

| Chose                                     | Over                              | Because                                                                                                                                                   |
| ----------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A modular monolith                        | Microservices                     | One engineer, and checkout needs one transaction. Boundaries are enforced, so a module can still be extracted ([0001](docs/adr/0001-modular-monolith.md)) |
| Capacity guarded by Postgres              | Redis counters, application locks | A constraint holds even when the application is wrong ([0002](docs/adr/0002-inventory-in-the-database.md))                                                |
| A transactional outbox                    | Publishing after commit           | No email for a sale that rolled back, and none lost for one that didn't ([0004](docs/adr/0004-transactional-outbox.md))                                   |
| REST and OpenAPI, with a generated client | tRPC, GraphQL                     | One contract for three web apps, two native apps and a future public API                                                                                  |
| A shared schema, scoped in three places   | A schema per tenant               | Simple operations, with isolation enforced by the schema, the client and the tests ([0003](docs/adr/0003-tenancy.md))                                     |
| An installable web scanner first          | A native scanner at launch        | It shipped sooner, and its offline rules (`packages/door-core`) now run in Mela Business too ([0006](docs/adr/0006-ticket-credentials.md))                |
| Sign-in by a code, Google or Apple        | Passwords                         | Families sign in with the mobile number a palace already has; there is no password to reset or leak ([0015](docs/adr/0015-takers-and-providers.md))       |

**Decisions I reversed**, which are as much a part of the record:

- **A personal workspace for families inside the organiser dashboard** ([ADR 0014](docs/adr/0014-one-account-and-the-personal-console.md)).
  I built it, used it as a family would, and found it put two kinds of people in one place. ADR
  0015 split the platform into people who take (buyers, families, guests) and people who provide,
  and dropped passwords on the way.
- **CI off until revenue** ([ADR 0009](docs/adr/0009-manual-releases.md)). A private repository
  ran out of free Actions minutes, so a local `pnpm gate` stood in for CI and stamped what could be
  released. With the repository public, CI runs on every push again and a release needs its pass
  ([ADR 0016](docs/adr/0016-public-repository-and-ci.md)).
- **Payment plans and reserved seating** were designed and then paused (decision 1094). Both
  served only the UK, and the launch is Nepal first: they wait until a paying customer asks.

## How it's tested

CI runs on every push and pull request: the same steps as `pnpm gate`, split into parallel jobs,
with one summary check, `CI passed`, that a release requires. CI also builds the API image once
per commit, and a release deploys that image by its digest, so production runs what was tested.

| Layer                      | What it holds                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`               | Formatting, migration SQL, lint, types, module boundaries, unit tests, dead code (knip), copy-paste (jscpd), and a lint ratchet whose per-file warning counts can fall but not rise |
| `pnpm coverage`            | Integration suites against real Postgres, PgBouncer in transaction mode and Redis, with coverage floors for money, inventory, auth and tenancy                                      |
| `pnpm test:one-connection` | The same suites on a one-connection pool, so a query that escapes its transaction fails instead of waiting                                                                          |
| `pnpm test:e2e`            | Playwright against production builds, on a database it creates and drops each run                                                                                                   |
| Performance budgets        | JavaScript bytes per page and Lighthouse timings on a simulated mid-range phone                                                                                                     |
| `pnpm load:oversell`       | k6: 100 buyers, 1 ticket, exactly 1 sale                                                                                                                                            |
| Security                   | Gitleaks over the whole history, `pnpm audit`, CodeQL                                                                                                                               |

Versions live in one catalog in `pnpm-workspace.yaml`, and strict peer dependencies make a
conflict fail the install instead of printing a warning.

## Running it locally

```bash
pnpm install
pnpm dev
```

`pnpm dev` writes `.env` from `.env.example`, starts Postgres, PgBouncer, Redis, Mailpit and S3-like
storage in Docker, applies migrations, seeds data and runs every app in watch mode. Nothing reaches
the internet: email lands in a local inbox.

|                       |                                |
| --------------------- | ------------------------------ |
| Storefront            | http://localhost:3000          |
| Dashboard             | http://localhost:3001          |
| Door scanner          | http://localhost:3002          |
| API and its reference | http://localhost:4000, `/docs` |
| Email inbox           | http://localhost:8025          |

Sign in as `admin@mela.com` with the code that lands in the inbox; nobody has a password. The seed
keeps an event in every state (full, partly sold, empty), so each screen can be seen with and
without data. The phone apps run in the iOS Simulator or an Android emulator
([`docs/23-mobile-apps.md`](docs/23-mobile-apps.md)).

**Needs** Node 24, pnpm 11 (`corepack enable`), Docker, and [Gitleaks](https://gitleaks.io) for the
commit hook.

## Repository layout

```
apps/
  api/          NestJS modules, run as an HTTP process and a worker
  web/          Storefront: discovery, event pages, checkout, a buyer's and a family's account
  dashboard/    Organiser and venue dashboard, and the platform console
  door/         Installable scanner that works without signal
  business/     Mela Business (Expo): palace staff, organisers, the door and the box office
  mobile/       Mela (Expo): buyers, families and their guests
packages/
  contracts/    Zod schemas, problem codes and rules shared by the API and every client
  api-client/   Typed client generated from the OpenAPI document
  db/           Prisma schema and migrations
  pricing/      Pure pricing calculations and the Money type
  native/       What both Expo apps share: theme, session, offline vault, UI kit
  buyer-core/   A buyer's and a family's rules, shared by the storefront and Mela
  door-core/    The offline door's rules, shared by the scanner and Mela Business
  emails/       React Email templates
  ui/           Web theme, tokens and shared components
  i18n/         Money, date and time-zone formatting, Bikram Sambat included
  config/       Shared TypeScript and ESLint configuration
infra/          Docker Compose for local services, and the API image
docs/           Architecture, ADRs, the decision log, runbooks
```

## Documentation

[Start here](docs/00-start-here.md) · [ADRs](docs/adr) · [Architecture](docs/05-system-architecture.md) ·
[Critical flows](docs/07-critical-flows.md) · [Security and privacy](docs/09-security-privacy-compliance.md) ·
[Engineering standards](docs/11-engineering-standards.md) · [Roadmap](docs/12-roadmap-delivery-plan.md) ·
[Decision log](docs/14-decision-log.md) · [Risks](docs/16-risks-open-questions.md) ·
[Known problems](docs/20-known-problems.md) · [Runbooks](docs/runbooks)

## How I work

I build Mela with AI coding agents (Claude Code) as pair programmers, and I own what ships: the
product, the architecture and every decision in the log. The agents work from `docs/` and
[`CLAUDE.md`](CLAUDE.md); I review each change, write or approve the tests for anything touching
money, inventory, auth or tenancy, and test every feature by hand before it is released. The
guardrails above (module boundaries, coverage floors, the lint ratchet, CI) exist so that neither
I nor an agent can quietly lower the bar.

## Licence

[AGPL-3.0](LICENSE). Read it, learn from it, run it. If you run a modified copy as a network
service, section 13 asks you to publish your source.

Built by [Saroj Adhikari](https://github.com/sarojadhikari076).
