# 0001. One NestJS modular monolith, run as an API and a worker

**Status:** Accepted · Log: 001, 013

## Context

One developer builds and runs Mela. The core flows (a checkout becoming an order, a refund, a
payout) each need several areas of the domain to change in one transaction. Microservices would
turn every one of those into a distributed transaction and a deployment problem.

## Decision

`apps/api` is a single NestJS application split into 27 modules under `src/modules`, each with
`api/`, `application/`, `domain/` and `infrastructure/`, and a public surface in its `index.ts`.
The same code runs as two processes: the HTTP API and a BullMQ worker for everything that can
happen after the response.

The boundaries are enforced, not hoped for: dependency-cruiser refuses an import that skips a
module's `index.ts`, a circular dependency, or framework code in `domain/`, and
`module-tables.spec.ts` refuses a repository that touches another module's tables.

## Consequences

- A purchase is one database transaction across inventory, checkout, orders and payouts. Modules
  that must take part expose methods that take the transaction client.
- A module can be extracted later along a boundary that is already real.
- The worker scales separately from the API, and a slow email or SMS gateway never holds a request.
