# Mela

**Two products on one platform, built for Nepal and Nepalis abroad, with a third planned as the main one.**

- **Functions** (planned, [doc 24](docs/24-marketplace.md)). A free planner a Nepali family runs its wedding, bratabandha or puja on, and a marketplace where local vendors get the family's requests, send offers and earn reviews from real bookings. Vendors subscribe; Mela never holds the family's money.

- **Ticketing** for concerts, festivals and community events. An organiser sets up an event and sells in minutes; a buyer sees one all-in price and gets a ticket by email or SMS that scans at the door with no signal.
- **Bookings for party palaces and banquet halls.** Halls and prices, the saait calendar, holds, quotes the family accepts, payments and receipts by cashier, and the forward book, for a business that runs on paper diaries today.

On the web: a storefront, an organiser dashboard with the platform console, and an installable door scanner. On phones: **Mela Business** for palace staff, organisers, the door and the box office, and **Mela** for buyers, families and their guests, both Expo apps on HeroUI Native that keep working with no signal.

A single-developer, production-intent SaaS: multi-tenant, real money, two countries' tax rules, two languages. It is a modular monolith whose hard parts — not overselling a ticket, not charging twice, not leaking one organiser's data to another — are enforced by the database rather than by good intentions.

> **Status.** Deployed on [`melatickets.com`](https://melatickets.com), running demo data until the first palace visits. Launching with palace bookings in Nepal and Stripe ticketing for UK and diaspora events; Khalti, eSewa and rupee payouts are built and wait on the Nepal company and merchant agreements. **No real payment has been taken yet.** [What's built](#whats-built) says what exists, and [`docs/20-known-problems.md`](docs/20-known-problems.md) says what doesn't.

<!-- facts:start (pnpm docs:facts writes this block) -->

|               |                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stack**     | TypeScript · NestJS 11 · Next.js 16 · Expo with HeroUI Native · PostgreSQL 18 + Prisma 7 · Redis + BullMQ · Stripe Connect, Khalti, eSewa · Better Auth |
| **Shape**     | 3 Next.js apps, 2 Expo apps and 1 API (HTTP and worker) in a pnpm + Turborepo monorepo · 37 API modules · 108 tables · 401 API operations               |
| **Tested by** | 409 unit and component spec files · 151 integration suites against real Postgres, PgBouncer and Redis · 75 browser specs                                |
| **Decisions** | [16 ADRs](docs/adr) for the load-bearing ones, and [every decision](docs/14-decision-log.md) with the option rejected and why                           |
| **Licence**   | [AGPL-3.0](LICENSE)                                                                                                                                     |

<!-- facts:end -->

---

## The five interesting problems

If you're reviewing this, start here. Each one is a real constraint with a measurable answer, not a framework tour.

### 1. The last ticket can only be sold once

Capacity is never checked-then-written. Every reservation is a single conditional `UPDATE` that keeps the invariant inside the statement, and a database `CHECK` is the final guard — so even a bug in the application cannot oversell.

```sql
-- packages/db/prisma/migrations/20261031171032_ticket_types_and_pools/migration.sql
ALTER TABLE "inventory_pool"
  ADD CONSTRAINT "pool_not_oversold" CHECK ("held" + "sold" <= "capacity");
```

Pools are always locked in id order, so concurrent baskets touching the same pools can't deadlock, and the expiry sweep uses `FOR UPDATE SKIP LOCKED` against a partial index. `pnpm load:oversell` runs 100 concurrent buyers at one ticket with k6 and asserts the database holds exactly one sale.

→ [`holds.repository.ts`](apps/api/src/modules/inventory/infrastructure/holds.repository.ts) · [`checkout.test.ts`](apps/api/test/checkout.test.ts)

### 2. One organiser can never see another's data

Tenancy is enforced in three independent places, so no single mistake exposes a tenant:

- **In the schema.** Child rows carry a composite foreign key to `(id, organization_id)`, so a row physically cannot reference a parent in another organisation.
- **In the client.** A Prisma `$extends` adds the organisation — and, for event-scoped staff, the events they're assigned to — to every query, and **fails closed**: an unknown model or an unrecognised operation throws rather than running unscoped.
- **In the tests.** [`authorization.test.ts`](apps/api/test/authorization.test.ts) walks the live route list and asserts every controller method declares a policy, then derives tenant-isolation cases from the OpenAPI paths — so a new endpoint is covered the day it's added.

→ [`tenant-prisma.service.ts`](apps/api/src/core/tenancy/tenant-prisma.service.ts) · [`event-scope.ts`](apps/api/src/core/tenancy/event-scope.ts)

### 3. Money is integers, and the server owns every price

Amounts are integers in minor units with a currency, never floats. The client sends ticket ids and quantities — never a price — and the server recomputes the total at payment time and compares it against Stripe's own figure before accepting anything. Fees, discounts and VAT are pure functions with property tests.

Replay safety is an index, not a lookup: webhook events are inserted against a unique `(provider, event_id)` and the handler only acts on a row it actually created, so a duplicate delivery does nothing even under a race. Every Stripe mutation carries an idempotency key, and re-pricing a basket bumps the attempt so the new charge gets a new key. A reconciliation job catches whatever a missed webhook left behind, within about fifteen minutes.

→ [`packages/pricing`](packages/pricing) · [`checkout-completion.service.ts`](apps/api/src/modules/checkout/application/checkout-completion.service.ts)

### 4. A ticket can't be forged, and the door works without signal

Each event's signing key is derived with HKDF from one secret and **never stored**, so a copy of the database doesn't let you mint tickets. Verification derives the key from the ticket's own event and requires the signature to resolve to that ticket id, so a swapped id fails. Replay is decided by a unique index, not a lookup — and the scanner keeps admitting people offline, then syncs and flags anything let in at two doors.

→ [`ticket-credential.ts`](apps/api/src/modules/ticketing/domain/ticket-credential.ts) · [`apps/door`](apps/door)

### 5. A palace can't book one hall twice, even when its halls combine

A palace's Grand Hall is often its two smaller halls opened into one, so booking the Grand Hall must block both, and either must block it. Each booking's blocks are written as ranges per physical hall part, and a GiST exclusion constraint refuses any two active blocks that overlap, so two managers holding the same saait date from two phones can't both win. The money follows the same rules as ticketing: integer paisa, receipts numbered per fiscal year, and payments recorded and seen by a named cashier before a receipt exists.

→ [`bookings`](apps/api/src/modules/bookings) · [`docs/22-party-palaces.md`](docs/22-party-palaces.md)

---

## Architecture

```mermaid
flowchart TB
  buyer([Buyer]):::person
  organiser([Organiser]):::person
  staff([Door staff]):::person

  buyer --> web["web<br/>storefront"]
  buyer --> mela["Mela<br/>Expo app"]
  organiser --> dash["dashboard<br/>+ /platform console"]
  organiser --> business["Mela Business<br/>Expo app"]
  staff --> door["door<br/>installable scanner"]
  staff --> business

  web --> api
  mela --> api
  dash --> api
  business --> api
  door --> api

  subgraph one["One codebase, two processes"]
    api["api — HTTP<br/>NestJS modules"]
    worker["api — worker<br/>jobs and schedules"]
  end

  api -- "writes events in<br/>the same transaction" --> pg[(PostgreSQL)]
  api --> redis[(Redis)]
  redis -- "outbox relay" --> worker
  worker --> pg
  worker --> stripe[Stripe, Khalti, eSewa]
  worker --> email[Email and SMS]
  api <--> stripe
  api --> r2[(Object storage)]

  classDef person fill:#1f2937,stroke:#9ca3af,color:#f9fafb
```

The API is a **modular monolith**: modules with enforced boundaries, run as an HTTP process and a worker process from one image, so what was tested is what runs. Writes publish to a **transactional outbox** in the same transaction as the change, and the worker relays them — a sale and the email about it can't disagree.

Module boundaries aren't a convention here; [`module-tables.spec.ts`](apps/api/src/module-tables.spec.ts) asserts that a module touches only its own tables, with every exception listed and given a reason, and fails if an exception outlives the code that needed it.

→ [`docs/adr`](docs/adr) · [`docs/05-system-architecture.md`](docs/05-system-architecture.md) · [`docs/07-critical-flows.md`](docs/07-critical-flows.md)

---

## What's built

| Built and working                                                                                                    | Designed, not built                                                                      |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Accounts, organisations, roles, two-step verification, event-scoped staff                                            | **Payment plans**: deposit and instalments ([Phase 5](docs/12-roadmap-delivery-plan.md)) |
| A first-run checklist for new organisers, and an account page                                                        | **Reserved seating** (Phase 6)                                                           |
| Events, ticket types, categories, add-ons, releases, option groups                                                   | **AI event drafting and sales questions** (Phase 7)                                      |
| Promo codes, fee modes, UK VAT and Nepal PAN/VAT invoices, entertainment-tax report                                  | Fonepay, NepalPay QR and ConnectIPS                                                      |
| Checkout with holds, in seven currencies                                                                             | Attendee messaging, a waiting room                                                       |
| Stripe Connect, Khalti and eSewa payments, webhooks, reconciliation, refunds                                         | Email change, passkeys                                                                   |
| A ledger, organiser checks and bank payouts in rupees                                                                |                                                                                          |
| Signed QR tickets, PDFs, email and SMS delivery, Find My Tickets                                                     |                                                                                          |
| Offline door scanner, gates, guest lists, a box office that sells at the door                                        |                                                                                          |
| Discovery: cities, venues, artists, search, a curated home page                                                      |                                                                                          |
| Dashboard reporting, CSV exports, live updates                                                                       |                                                                                          |
| Platform console: moderation, settings, fees, limits, complaints, view-as-organiser, audit logs                      |                                                                                          |
| Party palaces: halls, saait calendar, holds, waitlist, quotes, payments, receipts, function sheets, the forward book | Palace payments online                                                                   |
| The family pack: households, delegates, guests' passes, gifts and the ledger, a page for relatives abroad            |                                                                                          |
| Mela Business and Mela on iOS and Android: the palace's day, the door, the box office, buyers' tickets offline       |                                                                                          |
| English and Nepali throughout, with Bikram Sambat dates                                                              |                                                                                          |
| A buyer's own data export and erasure                                                                                |                                                                                          |

The marketing site says "Coming soon" for anything in the right-hand column. [`docs/20-known-problems.md`](docs/20-known-problems.md) is the full register of what's unfinished or deliberately left out.

**The one thing a reader should know:** the product has been proved in test mode, on the deployment and by the integration suite against provider fakes. No real payment has been taken, and the oversell load test has been run locally and not yet against the deployment.

---

## Running it

```bash
pnpm install
pnpm dev
```

`pnpm dev` writes `.env` from `.env.example` if needed, starts the local services in Docker, applies migrations, seeds data and runs every app in watch mode. Nothing reaches the internet: email goes to a local Mailpit inbox and object storage is a local SeaweedFS.

|                 |                                 |
| --------------- | ------------------------------- |
| Storefront      | http://localhost:3000           |
| Dashboard       | http://localhost:3001           |
| Door scanner    | http://localhost:3002           |
| API · reference | http://localhost:4000 · `/docs` |
| Email inbox     | http://localhost:8025           |

The phone apps run in the iOS Simulator or an Android emulator from a development build: `pnpm --filter @mela/business ios` and `pnpm --filter @mela/mobile ios` the first time, then `pnpm --filter <app> start` (Metro on 8081 and 8082). [`docs/23-mobile-apps.md`](docs/23-mobile-apps.md) has the rest.

Sign in as `admin@mela.com` with the code emailed to it, which lands in Mailpit at http://localhost:8025 (nobody has a password, ADR 0015). The seed keeps one event in each state — full, partially sold and empty — so every screen can be seen with and without data. `pnpm demo:record` records a captioned walkthrough.

**Prerequisites:** Node 24, pnpm 11 (`corepack enable`), Docker, and [Gitleaks](https://gitleaks.io) for the commit hook.

---

## Quality gates

`pnpm gate` runs the first four in one go and stamps the commit, CI runs the same steps on every push and pull request, and a release needs one of the two to have passed ([ADR 0016](docs/adr/0016-public-repository-and-ci.md)). Most also run in the commit hook on the files you touched. `pnpm load:oversell` needs a running stack and is run by hand.

| Command                         | What it holds                                                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                    | Formatting, migration SQL version, lint, types, module boundaries, unit tests, and a lint ratchet whose per-file warning counts may fall and may not rise |
| `pnpm test:integration`         | Real Postgres, PgBouncer in transaction mode, and Redis. Several suites get a database of their own                                                       |
| `pnpm test:e2e`                 | Playwright against production builds, on a throwaway database it creates and drops per run                                                                |
| `pnpm coverage`                 | Coverage floors for money, inventory, auth and tenancy specifically                                                                                       |
| `pnpm knip` · `pnpm duplicates` | Fails on an unused file, export or dependency; fails if copy-and-paste grows                                                                              |
| `pnpm measure:js` · `lhci`      | Byte budgets per page and Lighthouse timings on a simulated mid-range phone                                                                               |
| `pnpm load:oversell`            | k6: 100 buyers, 1 ticket, exactly 1 sale                                                                                                                  |
| `pnpm boundaries`               | Dependency direction between packages                                                                                                                     |

Versions live in one catalog in `pnpm-workspace.yaml`, and `strictPeerDependencies` makes a conflict fail the install rather than print a warning.

---

## Repository layout

```
apps/
  api/          NestJS modules, run as an HTTP process and a worker
  web/          Storefront: discovery, event pages, checkout, buyer tickets
  dashboard/    Organiser dashboard and the platform admin console
  door/         Installable scanner that works without signal
  business/     Mela Business: Expo app for palace staff, organisers, the door and box office
  mobile/       Mela: Expo app for buyers, families and their guests
packages/
  api-client/   Typed client generated from the OpenAPI document
  contracts/    Zod schemas, problem codes and rules shared by the API and every client
  native/       What both Expo apps share: theme, type scale, session, offline vault, UI kit
  buyer-core/   A buyer's and a family's rules, shared by the storefront and Mela
  door-core/    The offline door's rules, shared by the scanner and Mela Business
  db/           Prisma schema, migrations, generated client
  pricing/      Pure pricing calculations and the Money type
  emails/       React Email templates
  ui/           Theme, tokens, shared components
  i18n/         Money, date and timezone formatting
  config/       Shared TypeScript and ESLint configuration
infra/          Docker Compose and the API image
docs/           The single source of truth: architecture, ADRs, decisions, runbooks
```

## Documentation

`docs/` is written so that a person or an AI session can start from it with no other context, and it's updated in the same commit as the code it describes.

[**Start here**](docs/00-start-here.md) · [ADRs](docs/adr) · [Architecture](docs/05-system-architecture.md) · [Critical flows](docs/07-critical-flows.md) · [Security and privacy](docs/09-security-privacy-compliance.md) · [Engineering standards](docs/11-engineering-standards.md) · [Decision log](docs/14-decision-log.md) · [Risks and open questions](docs/16-risks-open-questions.md) · [Runbooks](docs/runbooks)

## How this was built

With an AI pair: it writes most of the code; I set the direction, review the code, test every feature by hand and own the decisions, and the decision log records where I overruled it. One `main` branch, no pull requests: each vertical slice is committed with its tests and its documentation, and lint, type, boundary, duplication and secret checks run before every commit.

## Licence

[AGPL-3.0](LICENSE). Read it, learn from it, run it yourself. If you run a modified copy as a network service, section 13 obliges you to publish your source.
