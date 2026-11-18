# 0002. Capacity is guarded by the database, not the application

**Status:** Accepted · Log: 009

## Context

An on-sale is a burst of buyers racing for the last tickets. Reading the remaining capacity and
then writing a sale lets two buyers both see one ticket left. Every application-level lock is a
bug waiting for the next code path that forgets it.

## Decision

Capacity lives in `inventory_pool` rows. A hold or a sale is one conditional `UPDATE` that keeps
the invariant inside the statement, and a `CHECK ("held" + "sold" <= "capacity")` is the final
guard, so even a bug in the application cannot oversell. Pools are locked in id order, so baskets
touching several can't deadlock. Holds expire through a sweep that uses `FOR UPDATE SKIP LOCKED`
against a partial index. Palace halls use a GiST exclusion constraint the same way, so no two
bookings can hold one hall and shift.

## Consequences

- Overselling is impossible by construction; `pnpm load:oversell` runs 100 concurrent buyers at one
  ticket and checks the database holds exactly one sale.
- Inventory SQL is hand-written where the ORM's read-then-update would be wrong, and lives in the
  inventory module's repositories.
- A payment that lands after its hold lapsed is either re-held, if the tickets are still there, or
  refunded (see decision 732 for how a refund and a parallel completion can't both win).
