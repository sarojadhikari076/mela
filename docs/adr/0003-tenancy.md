# 0003. Shared-schema multi-tenancy that fails closed

**Status:** Accepted · Log: 012

## Context

Every organiser's data lives in one database. Leaking one organiser's orders or attendees to
another would end the business, and "remember to add the WHERE" does not survive a codebase this
size.

## Decision

Tenancy is enforced in three independent places:

1. **The schema.** Child rows carry a composite foreign key to `(id, organization_id)`, so a row
   cannot reference a parent in another organisation.
2. **The client.** A Prisma `$extends` adds the active organisation (and, for staff scoped to
   events, their events) to every query, and throws on a model or operation it doesn't know rather
   than running it unscoped. Raw SQL carries `organization_id` by hand and is reviewed as such.
3. **The tests.** `authorization.test.ts` derives tenant-isolation cases from the live OpenAPI
   routes, so an endpoint is covered the day it is added.

## Consequences

- A forgotten filter is a thrown error in development, not a leak in production.
- Cross-tenant work (the platform console, sweeps across all organisations) uses the root client
  explicitly, which makes it easy to find and review.
