# 05. System Architecture

## Summary

A pnpm and Turborepo monorepo holding three Next.js apps (the storefront, the dashboard and the door scanner), two Expo apps (Mela Business for staff and Mela for buyers and families, doc 23), one NestJS modular monolith that runs as an API process and a worker process, and shared packages. PostgreSQL is the source of truth. Redis handles queues and short-lived state. Stripe holds the money.

```mermaid
flowchart TB
  buyer[Buyer] --> cdn[Vercel Edge]
  organiser[Organiser] --> cdn
  door[Door staff] --> cdn
  cdn --> web["apps/web: storefront, discovery"]
  cdn --> dash["apps/dashboard: organiser and platform admin"]
  cdn --> doorapp["apps/door: installable scanner, works offline"]
  web --> api["apps/api: NestJS HTTP"]
  dash --> api
  doorapp --> api
  stripe[Stripe] -- webhooks --> api
  api --> pg[(PostgreSQL)]
  api --> redis[(Redis)]
  worker["apps/api: worker process"] --> pg
  worker --> redis
  worker --> resend[Email]
  worker --> stripe
  api --> stripe
  api --> r2[Object storage]
  api --> claude[Claude API]
```

## Stack

### Version policy

Use the newest **stable** versions that work together. When "latest" and "compatible" disagree, compatible wins.

1. **No workarounds.** No `overrides`, `resolutions`, `--force`, `--legacy-peer-deps` or patched packages.
2. **No pre-release versions.** No RC, beta or canary releases.
3. **The whole set moves together.** Upgrade a major version only when every package that depends on it supports the new one.
4. **Each major upgrade is its own task.** It needs a clean install, a build and the full test suite.
5. **The lockfile is committed.** Everyone installs exactly the same versions.

One exception, for the mobile apps (decision 968): React Native's renderer refuses any React but
its own, so the apps' React, React Native and native modules are the exact set their Expo SDK pins,
in a `mobile` catalog of their own, and may trail the web's React by a patch.

The table below is a tested set, and the exact pins live in the `catalog:` in `pnpm-workspace.yaml`. It passes a strict install with no conflicts and a production build of every app. Integration tests against real Postgres, PgBouncer and Redis prove Prisma transactions, Better Auth and BullMQ at runtime. Neon itself is proven once staging exists.

### Tested versions

| Layer | Choice | Version | Why |
|---|---|---|---|
| Runtime | Node.js LTS | 24 | Current LTS line, satisfies all packages below |
| Monorepo | pnpm + Turborepo | 11.28.13 / 2.11 | Fast, cached, simple. Each project's optional peers come from its own dependencies, and jsdom's types aren't hoisted (decision 984) |
| Language | TypeScript strict | 6.0 | One language across the stack |
| Web | Next.js + React | 16.4 / 19.3 | Partial prerendering suits event pages |
| UI | HeroUI + Tailwind | 3.2 / 4.3 | Accessible React Aria base, CSS-variable theming |
| Icons | @gravity-ui/icons | 2.23 | The set HeroUI's docs use |
| Dashboard theme choice | next-themes | 0.4 | HeroUI's documented way to switch theme. No flash, and it follows the system by default |
| Accessible primitives | react-aria-components | 1.22 | Already HeroUI's peer dependency. Used directly only where HeroUI doesn't export a part, such as `Autocomplete` |
| Languages | next-intl | 4.14 | The storefront in English and Nepali, Nepali under `/ne`, its pages under `app/[locale]` and its messages in `apps/web/messages` (decision 440). The dashboard too, with no language in its addresses: the account's choice, its messages in `apps/dashboard/messages` (decision 442). Numbers in messages go through a named format with the numbering system set, never a bare `#`. The extractor is not used |
| Languages in emails and the door app | use-intl | 4.14 | next-intl's own core. For every email, outside React's tree: `createTranslator` over ICU messages in `packages/emails/src/messages`, a buyer's in the page's language and everyone else's in the one on their account (decisions 441 and 444). For the door app, which has no server per user: `IntlProvider` on the client, in the account's language, kept with the offline session |
| Checking translations | @formatjs/icu-messageformat-parser | 3.5 | The ICU parser next-intl uses, at its version, for `translationProblems` in `@mela/i18n`, which every app's messages spec runs (decision 443) |
| Devanagari in PDFs | @fontsource/noto-sans-devanagari | 5.3 | Noto Sans Devanagari's Devanagari subset, embedded in ticket PDFs, whose built-in fonts stop at Latin. Its WOFF files, as fontkit's subsetter fails on WOFF2 (decision 441) |
| Bikram Sambat | nepali-date-converter | 3.4 | Only its day arithmetic, in `@mela/i18n`: Intl has no Bikram Sambat calendar. Months are spelled by us, as Nepali calendars spell them (decision 439) |
| Dates in forms | @internationalized/date | 3.12 | HeroUI's date components use it, and it converts wall-clock time safely across timezones |
| Dashboard tables | Our `DataGrid` on HeroUI's Table | - | HeroUI's DataGrid is a paid Pro component. The server sorts and pages, so no table library is needed |
| Fonts | Space Grotesk and Archivo on the storefront, Inter on the dashboard | n/a | Free fonts, self-hosted through `next/font`. The storefront's share cards read the same families' variable files, with Noto Sans Devanagari's, from `apps/web/src/app/fonts` (decision 587) |
| Share cards | harfbuzzjs | 1.6 | HarfBuzz in WebAssembly, the shaper browsers use, setting the organiser pages' share cards as outlines for `next/og`, whose Satori can't shape Devanagari. Server only, and a `serverExternalPackages` entry so its WebAssembly is read from `node_modules`; the cards are cached with `'use cache'`, and `outputFileTracingIncludes` keeps their fonts in the server's files (decision 587) |
| Forms | React Hook Form + Zod | 7.91 / 4.6 | Same schema on client and server |
| Charts | Recharts | 3.10 | For interactive time series. Static bars are divs with a width |
| Motion | None. `packages/ui/motion.css` and two helpers | n/a | CSS covers everything the apps need and weighs nothing, so no animation library is installed in any app (decision 317) |
| 3D | three.js | 0.187 | The hero field only, in `packages/ui`, reached at `@mela/ui/hero-field` and behind a dynamic import: a chunk of its own that only the storefront heroes and the auth pages pull in, and that none of them pays for until a field is on screen (decisions 316 and 318). No React Three Fiber and no drei: one mesh and one shader buy nothing from a component tree |
| API | NestJS | 11.2 | Structured modules, dependency injection |
| Validation | Zod via nestjs-zod | 5.5 | One schema family, and it generates OpenAPI |
| API client | @hey-api/openapi-ts | 0.99 | Generates the typed client from OpenAPI, and supports TypeScript 6. Its `@tanstack/react-query` plugin generates query options, behind the `@mela/api-client/query` entry point so only the dashboard imports them |
| Authorization rules | @casl/ability | 7.1 | One ability table the API and the dashboard both read. The plain `Ability` class, never `createMongoAbility`, so the Mongo matcher never reaches a bundle (decision 294) |
| Dashboard data fetching | @tanstack/react-query | 5.106 | Server components still do the first paint. The cache serves the drawers, the live tables and anything that polls, and a live signal drops the reads it made stale (decision 296) |
| ORM | Prisma | 7.10 | Strong tooling, latest stable line |
| Request context | nestjs-cls | 7 | Holds the tenant and the actor for the length of a request |
| Database | PostgreSQL | 18 locally | Staging must match. If Neon only offers 17 stably, change the Compose and test images to match |
| Queue | BullMQ, @nestjs/bullmq, ioredis | 6.5 / 11.0 / 6.0 | Delayed jobs and retries, official Nest module. BullMQ 6 made ioredis an optional peer, so it's a direct dependency |
| Cache and ephemeral state | Redis | 7+ | Queues, rate limits, live update pub/sub, waiting room |
| Auth | Better Auth with @thallesp/nestjs-better-auth | 1.7 / 2.8 | Self-hosted, organisations, 2FA. Passkeys are (planned) |
| Password hashing | @node-rs/argon2 | 2.2 | Argon2id, as doc 09 requires. Prebuilt binaries, so no install script |
| Payments | Stripe, Accounts v2 | SDK 23.1, Stripe.js 10.2, React Stripe.js 7.0 | See doc 07 |
| Email | Resend + React Email | 6.35 / 6.11 | Templates in code. React Email 6 ships as one package |
| SMS | Sparrow SMS, Twilio, libphonenumber-js | REST v2 / REST 2010-04-01 / 1.13 | Sparrow for Nepal, Twilio for six other countries, each through its REST API with `fetch`; libphonenumber-js's mobile metadata on the API only (decision 454) |
| Files | Cloudflare R2 | n/a | Cheap, no egress fees. SeaweedFS `chrislusf/seaweedfs:4.50` locally, because the MinIO images are gone from Docker Hub and quay.io |
| Search | PostgreSQL `pg_trgm` | n/a | Contains-matching on orders and attendees today. Full text search is (planned), with discovery |
| AI (planned) | Claude API | Claude 5 family | Not installed. Doc 12, Phase 7 |
| Errors | Sentry | 11.10 | Errors plus release tracking |
| Logs | Pino via nestjs-pino | 10 / 5.3 | Structured JSON with a request id |
| Telemetry (planned) | OpenTelemetry + Grafana Cloud | n/a | Not installed. Sentry and structured logs are what exists |
| Product analytics (planned) | PostHog | n/a | Not installed |
| Mobile | Expo, React Native, HeroUI Native, Uniwind | SDK 58 / 0.88.1 / 1.1.1 / 1.14 | Mela Business is being built (doc 12's M1), Mela comes later. They share `contracts`, `pricing`, `i18n` and the API client with the web. The exact set is the `mobile` catalog in `pnpm-workspace.yaml`; doc 23 has the whole stack (decisions 966 to 983). M1 adds expo-sqlite with SQLCipher, expo-crypto, expo-file-system and expo-font, and TanStack Query's persister at 5.106 (decision 994); M2 adds expo-splash-screen (decision 995) `@react-native-community/datetimepicker` (decision 997), and expo-print and expo-sharing (decision 1000); the design system adds expo-symbols, expo-image and FlashList, and turns on React Compiler (decision 1015); M6 adds `@lodev09/react-native-true-sheet` 4.1.2, HeroUI Native's optional peer for its bottom sheet (decision 1017), and expo-web-browser and expo-document-picker (decisions 1025, 1027), expo-image-picker 58.0.10 and `@internationalized/date` from the web's catalog (decision 1023) |
| Lint | ESLint, typescript-eslint | 9.39 / 8.72 | Strict type-checked rules |
| Tests | Vitest, Testcontainers, Supertest | 5.0 / 12.2 / 7.3 | Unit and integration, with real services |
| End-to-end | Playwright | 1.64 | Real browser against the running stack |
| Boundaries | dependency-cruiser | 18.7 | Enforces the module rules below |

### Why some versions are held back

| Package | Using | Newest | Why |
|---|---|---|---|
| NestJS and its official packages | 11 | 12 | `nestjs-zod` supports NestJS up to 11, so 12 can't install cleanly |
| TypeScript | 6 | 7 | `@thallesp/nestjs-better-auth` supports TypeScript up to 6 |
| Prisma | 7.10 | 8 RC | Version 8 is a release candidate |
| ESLint | 9 | 10 | The plugins inside `eslint-config-next` (`import`, `react`, `jsx-a11y`) don't accept 10 yet. npm marks 9 as no longer supported, so move up as soon as they do |
| pnpm | 11 | 12 | Not yet tested with `turbo prune` |

These are not permanent. Move up once the blocking package supports the new version and the whole set passes the same checks.

**Install warning:** npm's `latest` tag for Prisma currently points to `8.0.0-rc.29`, so a plain `pnpm add prisma` installs a release candidate. Always install `prisma@7.10.x` and `@prisma/client@7.10.x` explicitly.

**Matching NestJS packages:** with NestJS 11, use `@nestjs/swagger` 11, `@nestjs/bullmq` 11, `@nestjs/config` 4 and `@nestjs/throttler` 6.

**No Nest CLI:** the API builds with plain `tsc`. `@nestjs/cli` pins a webpack version that its own dependencies have outgrown, so it can't pass a strict install, and we use neither its builder nor its generators.

**Release age gate:** pnpm refuses versions published in the last 24 hours and quietly adds them to `minimumReleaseAgeExclude`. Don't keep those entries. Pin the newest version that passes the gate.

## Repository layout

```
mela/
├── apps/
│   ├── web/              # Storefront, discovery, buyer tickets, in English and Nepali
│   ├── dashboard/        # Organiser dashboard and platform admin
│   ├── door/             # The door scanner: an installable PWA that works offline
│   ├── api/              # NestJS: main-http.ts and main-worker.ts
│   ├── business/         # Mela Business, the staff app (Expo: doc 23)
│   └── mobile/           # Mela, the buyer app (Expo: doc 23)
├── packages/
│   ├── contracts/        # Zod schemas and endpoint definitions
│   ├── api-client/       # Typed client generated from OpenAPI
│   ├── db/               # Prisma schema and migrations. The seed is apps/api/src/seed
│   ├── pricing/          # Pure pricing and fee calculations
│   ├── ui/               # Theme, tokens, shared components
│   ├── emails/           # React Email templates
│   ├── i18n/             # Formatting for money, dates, timezones, and Bikram Sambat
│   ├── config/           # Shared TypeScript, lint and test config
│   ├── native/           # What the two apps share, read as source (doc 23, decision 987)
│   ├── door-core/        # The door's offline rules, for both doors (decision 1003)
│   └── buyer-core/       # The basket, listing filters and checkout rules, for the storefront and Mela (1037)
├── infra/                # Docker Compose, Dockerfiles, deployment config
├── scripts/              # Repository scripts, such as the one behind `pnpm dev`
├── load-tests/           # k6 scenarios
├── docs/                 # Plans, architecture, decisions, runbooks
├── .claude/              # Project hooks for AI sessions
├── CLAUDE.md             # Loaded by every AI session
└── turbo.json
```

### How packages are consumed

`packages/ui` also holds the offline pieces the door app and the family's gift table share
(decision 952): `@mela/ui/sealed-vault`, values sealed in an IndexedDB database of the app's own
under a non-extractable key made on the device, and `@mela/ui/reconnect`, the retry schedule for
sending what waited for signal. `core/sealing` holds the server's sealed-at-rest primitives and the
key ring, which payouts and gifts both use, each under keys derived for its own purpose (954).

Everything is ESM. Each shared package compiles to `dist/`, because NestJS runs compiled JavaScript and can't import TypeScript source at runtime. Next.js uses the same compiled output, so both sides see one build. `packages/ui` alone uses bundler module resolution, because HeroUI's types need it and only Next.js imports that package.

### Why two Next.js apps

The storefront is public and must be extremely fast, while the dashboard is private and data-heavy. Separate apps keep their bundles, deployments and failure modes apart. A bad dashboard release cannot take ticket sales down.

### Why one API

A modular monolith has the clean boundaries of services without network failures or distributed transactions. Selling a ticket must atomically touch inventory, orders and payments, and one database transaction is the simplest correct way to do that.

## Backend modules

Each module lives in `apps/api/src/modules/<name>`. Shared infrastructure that isn't a business module, such as configuration, the database, queues, logging, health and the error filter, lives in `apps/api/src/core`. Modules may import `core`, and `core` may never import a module.

**25 modules exist today** (`ls apps/api/src/modules`). Those still to come are marked
**(planned)** with the phase of doc 12 that builds them, so a reader can tell intent from reality.
This table is behind the code: `complaints`, `invoices`, `payouts` and `platform-settings` exist
and have no row yet, and `discovery` is built (decisions 520 to 534).

| Module | Owns |
|---|---|
| `identity` | Users and sessions. API keys are planned with the public API (doc 08) |
| `organizations` | Tenants, members, roles, Stripe account link, and `GET /v1/me`, because it carries memberships (decision 286) |
| `events` | Events, occurrences, venues, content, and the routes for event images |
| `media` | Images: upload addresses, checking, re-encoding, storage. Has no routes, and sits below `events` and `catalog` |
| `catalog` | Ticket types, add-ons, questions, sales windows |
| `inventory` | Pools, holds, capacity guarantees |
| `seating` | **(planned, doc 12 Phase 6)** Plans, sections, seats, seat assignment |
| `promotions` | Discount codes |
| `checkout` | In-progress purchases, price quotes |
| `orders` | Orders, order items, timeline |
| `paid-orders` | The one writer of a paid order, for checkout, the box office and guest lists: the order, its first timeline line, `ORDER_PAID`, the ledger entry and the invoice, in the seller's transaction (decision 1077). Owns no table |
| `payments` | The payment-provider seam (`PaymentProvider`, offered by currency and chosen by the buyer through `PaymentProviders`, decisions 434 and 437), Stripe (`StripePayments` over `StripeApi`), and Khalti and eSewa for rupees (`KhaltiPayments` over `KhaltiApi`, decision 436; `EsewaPayments` over `EsewaApi`, decision 437), Stripe Connect accounts, webhook intake |
| `guests` | Guest lists and CSV imports. Sits above `orders`, `inventory`, `catalog` and `ticketing`. A guest is an order, so `orders` owns the table and `GuestOrdersRepository` |
| `refunds` | Refunds and cancelling an order. Sits above `orders`, `ticketing`, `inventory`, `promotions` and `payments`, and its provider calls go through `PaymentProviders`, to the provider the order was paid through |
| `payment-plans` | **(planned, doc 12 Phase 5)** Schedules, instalments, retries, default handling |
| `ticketing` | Issued tickets, QR signing, PDFs, and texting an order's tickets (`OrderTexts`) |
| `box-office` | Selling at the door and through outlets (decisions 456 to 458): `allocation`, the places set aside for each seller; `BoxOfficeSales`, a sale through the same catalog, prices, inventory, order and ticket code as checkout, idempotent by the device's key; and the takings report. Sits above `catalog`, `inventory`, `orders` and `ticketing`, like `guests`, with no worker side |
| `messaging` | Messages the buyer pays to get their tickets by: the `message` table, `PaidMessages`, which sends an SMS at most once through `SmsSender` in `core/sms`, and `CodeAllowance`, the per-number and daily limits on codes, in Redis (decisions 448 and 453). `SmsSender` picks a gateway by the number's country: Sparrow for Nepal, Twilio for the rest, Mailpit locally; `core/sms/phone-numbers.ts` reads a typed number with libphonenumber-js's mobile rules, on the server only (decision 454). No routes, so the API and the worker share it |
| `checkin` | Scans, gates, offline sync |
| `notifications` | Push to the apps (decision 1001): the `device` table, `POST /me/devices`, and `Pushes`, which sends through Expo, or Mailpit locally, and drops dead tokens. Who is pushed what stays with the module that knows it, as `organizations`' `staff.push`. Preferences and attendee messaging are still planned (doc 12 Phase 4); until then each module sends the emails its own changes cause, and `organizations` owns the `team.notice` topic (doc 14, decision 255) |
| `issues` | Attendee reports: lost and found, safety, accessibility and other problems at an event, with their threads. Sits above `events` and `orders`, and only reads them |
| `reporting` | **(planned, doc 12 Phase 4)** Read models, exports. Doc 18's open question 1 asks whether it should start sooner, to break the two worst edges in `catalog` |
| `discovery` | **(planned, doc 12 Phase 7)** Public listing, search. Moderation is built: `event.is_listed` plus staff approval lives in `events` and `platform-admin` (decision 307) |
| `assistant` | **(planned, doc 12 Phase 7)** AI features |
| `venues` | A venue's halls and the parts they combine from, shifts, the price card and booking terms (doc 22, decisions 672 to 674), under `/v1/organizations/:orgId/venue`. Its routes carry `@RequireLine('venue')`, and every change is one `PRICE_CARD_CHANGED` audit entry. Sits above `organizations`, for the venue's currency |
| `bookings` | **(doc 12 Phase P, P1d to P1h built)** Enquiries, holds and waitlists, bookings and quotes, payment schedules, payments recorded, receipts, changes, the forward book, function sheets. `HallBlock`'s exclusion constraint refuses a double booking (decision 662). Exports `FamilyBookings`, the family's read of a booking and its money, to `hosts` (decision 921) |
| `contacts` | An account's contacts (ADR 0014, decision 1126): `/v1/contacts`, for the signed-in account by its own id; owns `contact`. Exports `ContactBook`, which `hosts` invites from and keeps a function's guests through, and declares `ContactHistory`, the port `hosts` provides globally for a contact's invitations, since `hosts` imports this module |
| `hosts` | **(doc 12 Phase P2; P2a to P2c built)** The family pack: the family's page under `/v1/family`, opened by a code texted to the host's or a delegate's mobile and a signed seven-day proof, and the people the host trusts (decisions 921 to 925). Reads a booking only through `bookings`' `FamilyBookings` port (`FamilyBookingsModule`, no routes); its routes are public and answer to the family's proof, never a venue role. Households and their answers (P2b, 926-929) are on the same routes, a household's own link at `/v1/household-invitations`, and the venue reads counts at `venue/bookings/:id/headcount`. P2c's household passes (930-933) make the function a private event through the ports `events`, `catalog`, `guests` and `ticketing` export (`EventsService`, `TicketCategoriesService`, `TicketTypesService`, `GuestsService`, `PassAdmits`, `TicketQrs`), and read the door's count through `checkin`'s `Arrivals`; it owns `function_event`. Its worker side follows `bookings`' `booking.changed` to keep a function's event and passes in step with the booking (934), with the worker modules of `events`, `catalog`, `guests` (`GuestsWorkerModule`) and `ticketing` |
| `gifts` | **(doc 12 Phase P2; P2d built)** The sagun ledger (decisions 950 to 957): gifts written at the gift table, struck and corrected, the ledger and its totals, and the family's book across its functions and what it gave, under `/v1/family/bookings/:id/gifts`. Reaches access only through `hosts`' `FamilyAccessModule`; seals giver, amount and note under the gift keys (`core/sealing`, 954); gives the privacy module its export and erasure through `GiftsPrivacyModule`, with no routes. No venue role reaches it |
| `abroad` | **(doc 12 Phase P2; P2e built)** The page from abroad (decisions 958 to 965): public by its key under `/v1/abroad/:key` (the page, the hall's screen, blessings), and the host's under `/v1/family/bookings/:id/abroad` through `hosts`' `FamilyAccessModule`. Uses `media`'s object storage and re-encoding for the family's QR, and `core/bot-check` (moved from `checkout`) for blessings; gives the privacy module erasure through `AbroadPrivacyModule`, with no routes |
| `gifts` | **(planned, doc 12 Phase P2)** The sagun ledger, which belongs to the family and is kept from the venue (decision 666) |
| `occasions` | **(K1.1 built, decision 1107)** The family's own function (ADR 0013) under `/v1/occasions`: starting one with its kind's ceremonies, the list a proved number reaches, changing and cancelling one, the saait finder, and the code a number with no booking starts with (its worker side, `OccasionsWorkerModule`). Scoped by membership through `core/occasion-scope`, never by organisation; provides the `OccasionMemberLookup` port `OccasionGuard` reads. Uses `places` to check a place, `platform-settings`' `SaaitDates`, and `ticketing`'s code issuer. **(planned, K1.2 to K1.8)** Co-hosts, the plan, the budget, vendors added by hand; absorbs `hosts` |
| `places` | **(K1.1 built)** Nepal's 7 provinces, 77 districts, 753 local levels and 6,743 wards, reference data written by a migration, served whole at `GET /v1/places` |
| `vendors` | The vendor waitlist (K0, decision 1104): `POST /v1/vendor-interest`, public, and the repository `platform-admin` reads for staff. **(planned, Phase K2)** Vendor pages, categories, areas, packages, portfolios, crews and their calendar blocks, verification (doc 24) |
| `requests` | **(planned, Phase K3)** Families' requests, matching to vendors, offers and revisions |
| `engagements` | **(planned, Phase K3)** Vendor bookings, their schedules and delivery dates |
| `conversations` | **(planned, Phase K3)** Chat between a family and a vendor |
| `reviews` | **(planned, Phase K4)** Reviews of vendor bookings, replies and disputes |
| `subscriptions` | **(planned, Phase K5)** Mela's plans and quotas for vendors, and its own invoices to them |
| `audit` | Audit log |
| `privacy` | A person's own record, under UK GDPR: the self-service export at `/v1/buyer-data`, proved with an emailed code. Crosses organisations on purpose, because a buyer is not a tenant, and reads through the owning modules' repositories |
| `platform-admin` | Mela's back office under `/v1/platform`: overview, organisations, events, people, orders, the platform log, support notes and system health. Reads across every table through its own read model, and changes things only through the owning module (decision 271). The console is `/platform` in the dashboard |

### Module structure

```
modules/orders/
├── orders.module.ts
├── index.ts                # The only public surface
├── api/                    # Controllers, HTTP mapping
├── application/            # Use cases
├── domain/                 # Entities, state machine, rules: no framework imports
├── infrastructure/         # Prisma repositories, adapters
└── events/                 # Domain events published and consumed
```

### Boundary rules, enforced in CI

1. A module imports another module only through its `index.ts`.
2. A module's repositories touch only that module's tables.
3. `domain/` imports no NestJS, Prisma or HTTP code.
4. No circular dependencies between modules.

Enforce these with dependency-cruiser, in `apps/api/.dependency-cruiser.cjs`. A rule that CI does not check will decay. Rule 2 is about tables, not imports, so dependency-cruiser can't see it. `apps/api/src/module-tables.spec.ts` is that check (doc 18). See doc 16.

**Pragmatic exception:** a purchase confirmation spans inventory, orders and payments in one transaction. These modules expose transaction-aware methods, taking the transaction client as an argument, rather than pretending they are remote services.

**How a transaction is written.** `prisma.$transaction(async (transaction) => …)`, with the client passed to every collaborator by hand. All 93 of them do this. There is no decorator and no ambient context: the client is visible at the call site, a raw query and a model call go through the same one, and nothing can silently run outside the transaction it looks like it is in. `apps/api/test/transactions.test.ts` proves the properties that matter against PgBouncer in transaction mode, through this style rather than through a library's.

### Communication between modules

| Need | Mechanism |
|---|---|
| Must succeed together | Direct call inside one transaction |
| React to something that happened | Domain event via the transactional outbox |

```mermaid
flowchart LR
  uc[Use case] -->|same transaction| table[(Business tables)]
  uc -->|same transaction| outbox[(outbox table)]
  relay[Outbox relay] --> outbox
  relay --> q[BullMQ]
  q --> email[Send tickets]
  q --> reports[Update read models]
  q --> hooks[Outbound webhooks]
```

Handlers subscribe through `DomainEventRegistry` in a worker module, and a handler that throws is retried 5 times with a growing delay. Modules call `writeOutboxEvent` in their own transaction. A worker publishes pending events every 5 seconds, using the event id as the job id, so a repeat publish adds no second job.

Writing the event in the same transaction means a crash can never leave an order paid with no ticket email queued. Consumers must be idempotent, because delivery is at least once.

## Frontend architecture

### Storefront rendering

Event pages use Next.js Cache Components with partial prerendering.

| Part of the page | Strategy |
|---|---|
| Hero, description, lineup, FAQs | Cached for a minute, tagged `event:<slug>` (decision 118) |
| Cover, logo and listing images | `next/image`, resized for each screen from the stored copy (decision 288) |
| Live availability and prices | Dynamic, streamed inside Suspense |
| Checkout | Fully dynamic, client-driven |

Edits appear within a minute. An internal revalidation endpoint can make that seconds, if it's needed. A build runs without the API, so `/e/[slug]` is checked against a placeholder, and real events render on their first visit.

### Data access

- Server components call the API using the generated client.
- Dashboard pages are server components that read through `apps/dashboard/src/lib/server/session.ts`. Client components call the same generated client through `attempt`, which turns a reply into success or the API's own words.
- Every server render, prefetch and refresh of a dashboard page pays for its layouts, so the shell is kept to three calls: `GET /v1/me` with memberships, the bell's attention reply with issue counts, and one list of the newest 100 events, which `getEventDirectory` shares with the page. Reads that a layout and its page share are wrapped in React's `cache`. Every link is an `AppLink`, the one house anchor: it reports its own waiting to the page rail through `useLinkStatus` (decision 411), and with `prefetchOnHover` it prefetches when someone points at it rather than all at once, which is what long lists of event links use (decision 286).
- Dashboard and storefront forms use HeroUI components, wired to React Hook Form and the shared Zod schemas. Text fields are `FormTextField` from `packages/ui`, so both apps show hints and errors the same way. Plain HTML is only for layout elements HeroUI doesn't provide, such as `main` and `header`, and for five cases a HeroUI component can't serve, each with a comment saying why: the ticket board's drag handles, because dnd-kit's pointer listeners need the element; a ticket card's whole-card target; the door's full-screen scan result; the Orders table's links, which open the drawer on a plain click and a new tab on a modifier click; and the report form's hidden trap field. Links styled as buttons use HeroUI's `buttonVariants` on an anchor, as HeroUI recommends.
- Sign-in calls reach Better Auth on the API through the app's own origin: each `next.config.ts` rewrites `/v1/:path*` to `API_URL`, and `NEXT_PUBLIC_API_URL` is deliberately empty, so the browser only ever calls the origin it is on and the session cookie is first-party (decisions 388 and 389). Server components forward the session cookie to `GET /v1/me`, so the API decides who is signed in. Google and Apple go through the API too: the dashboard asks Better Auth for the provider's address, the provider returns to `/v1/auth/callback/:provider` on the API, and the API sends the browser back to the dashboard signed in. The dashboard's 2FA QR code is drawn in the browser with `qrcode`.
- Next.js server actions are not used for business logic. All logic stays in the API, so the future mobile app and public API get identical behaviour.

### How the dashboard is laid out

Four layers, each allowed to import only the ones below it, enforced by `apps/dashboard/.dependency-cruiser.cjs`.

| Layer | Holds | Rule |
|---|---|---|
| `src/app/` | Next.js routes | Nothing imports a route |
| `src/components/<area>/` | One folder per domain area: events, orders, tickets, guests, issues, promotions, team, door, security, settings, audit, organizations, platform, auth | An area never reaches into another area. The one exception, with its reason in the config, is the guest list opening the order drawer, because a guest is an order |
| `src/shared/` | The cross-area layer: `charts/`, `data/`, `live/`, `shell/`, `forms/`, and the single-file components several areas use | Knows no area, so nothing here may import `components/` |
| `src/lib/` | Helpers with no renderer: pure ones at the top, with `server/` for reads that need `next/headers`, `browser/` for code that touches `window`, and `labels/` for the label and copy maps | A pure helper may not import `server/` or `browser/`, and those two may not import each other |

The storefront and the door app have the same idea in a smaller shape, with their own configs. Doc 18 records what Phase 2 moved to get here.

### Tenant routing

| URL | Purpose |
|---|---|
| `melatickets.com/` | The storefront's home page. Discovery (browse, filters, search) is planned, doc 12 Phase 7 and stream C |
| `melatickets.com/o/<org-slug>` | Organiser profile (planned, Phase 7) |
| `melatickets.com/e/<event-slug>` | Event page |
| `app.melatickets.com` | Dashboard |
| `door.melatickets.com` | Door app |
| `api.melatickets.com` | API (parked, doc 20: the apps reach it through their own `/v1` proxy) |
| Custom domains | After launch |

`melatickets.co.uk` waits for launch (decision 388); `runbooks/domain-setup.md` has the records.

## Scaling path

Do not build later stages early. Each has a clear trigger.

| Stage | Trigger | Change |
|---|---|---|
| 1. Launch | Now | 2 API and 1 worker container, one Postgres, one Redis |
| 2. Growth | Sustained p95 over target | More API replicas, read replica for reports, tuned indexes |
| 3. Big on-sales | First sale above 5,000 tickets in an hour | Waiting room enabled by default, CDN-served availability |
| 4. Heavy search | Search dominates DB load | Move search to Typesense |
| 5. Team growth | Module needs independent scaling or ownership | Extract it into a service. Outbox events become the contract |
