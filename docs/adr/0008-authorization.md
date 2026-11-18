# 0008. Every endpoint is denied until it declares who may call it

**Status:** Accepted · Log: 007

## Context

A SaaS dashboard grows endpoints every week. The safe default has to be "no", and the roles an
organisation's members hold (owner, admin, finance, manager, door staff, seller) must mean the same
thing to the API and to the dashboard that hides buttons.

## Decision

Better Auth handles sign-in, sessions, two-step verification and organisations. A global guard
refuses any route without a policy; a policy is `@Public()`, signed in, or an ability from one CASL
table in `packages/contracts`, shared by the API's guard and the dashboard's UI. Outsiders get 404,
not 403, so they learn nothing. Money and team changes need two-step verification. Mutations with
a cookie must come from a Mela origin, and a session is honoured only from the apps people sign in
to (decision 733).

## Consequences

- A new endpoint without a policy fails `authorization.test.ts`, which walks the route list.
- The dashboard can never show a button the API would refuse, because both read one table.
