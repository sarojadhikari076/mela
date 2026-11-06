# TicketPulse

Self-serve ticketing for festivals and independent events. Organisers set up an event, connect Stripe and start selling in minutes. Buyers get a fast checkout with honest, all-in prices, and festivals get real payment plans.

Plans, architecture and decisions live in [`docs/`](docs/00-start-here.md). The current state of the build is in [`docs/STATUS.md`](docs/STATUS.md).

## Prerequisites

| Tool                             | Version | Used for                              |
| -------------------------------- | ------- | ------------------------------------- |
| [Node.js](https://nodejs.org)    | 24      | Everything                            |
| [pnpm](https://pnpm.io)          | 11      | Packages. `corepack enable` is enough |
| [Docker](https://www.docker.com) | Current | Local services and integration tests  |
| [Gitleaks](https://gitleaks.io)  | 8       | Secret scanning in the commit hook    |

## Getting started

```bash
pnpm install
pnpm dev
```

`pnpm dev` creates `.env` from `.env.example` if needed, starts the local services, applies migrations, and runs every app in watch mode.

| What                     | Where                      |
| ------------------------ | -------------------------- |
| Storefront               | http://localhost:3000      |
| Dashboard                | http://localhost:3001      |
| Door scanner             | http://localhost:3002      |
| API                      | http://localhost:4000      |
| API reference            | http://localhost:4000/docs |
| Email inbox (Mailpit)    | http://localhost:8025      |
| Postgres, direct         | `localhost:5544`           |
| Postgres, through pooler | `localhost:6544`           |
| Redis                    | `localhost:6380`           |
| Object storage (S3 API)  | http://localhost:8334      |

The ports are specific to this project, so they don't collide with a Postgres or Redis already running on the machine.

## Commands

| Command                 | What it does                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `pnpm dev`              | Starts everything for local development                        |
| `pnpm check`            | Formatting, lint, types, module boundaries and unit tests      |
| `pnpm test`             | Unit tests                                                     |
| `pnpm test:integration` | Integration tests against real Postgres, PgBouncer and Redis   |
| `pnpm test:e2e`         | Playwright tests, on a throwaway database it creates and drops |
| `pnpm db:reset`         | Puts the development database and its buckets back to the seed |
| `pnpm build`            | Builds every package and app                                   |
| `pnpm format`           | Formats the repository                                         |
| `pnpm db:migrate`       | Creates and applies a migration after a schema change          |
| `pnpm db:studio`        | Opens Prisma Studio                                            |
| `pnpm openapi`          | Regenerates the API contract after an endpoint changes         |
| `pnpm services:down`    | Stops the local services                                       |

## Repository layout

```
apps/
  api/          NestJS: one codebase, run as an HTTP process and a worker process
  web/          Storefront, discovery and buyer tickets
  dashboard/    Organiser dashboard and platform admin
  door/         The door scanner, an installable web app that works without signal
packages/
  api-client/   Typed client generated from the OpenAPI document
  config/       Shared TypeScript and ESLint configuration
  contracts/    Zod schemas shared by the API and its clients
  db/           Prisma schema, migrations and client
  emails/       React Email templates
  i18n/         Formatting for money, dates and timezones
  pricing/      Pure pricing calculations and the Money type
  ui/           Theme, tokens and shared components
infra/          Docker Compose and the API image
docs/           The single source of truth for the project
  runbooks/     What to do when something is wrong
```

## How work happens

There is one branch, `main`. Each slice is committed locally, and the commit hook runs lint, types, module boundaries, secret scanning and affected tests. See [`docs/11-engineering-standards.md`](docs/11-engineering-standards.md).

Versions are pinned in one place, the catalog in `pnpm-workspace.yaml`, and strict peer dependencies make any conflict fail the install. See the version policy in [`docs/05-system-architecture.md`](docs/05-system-architecture.md).
