-- Three periodic sweeps had no index that could serve them, so each ran a sequential scan of a
-- table that only ever grows. Nothing was wrong with the results; the cost simply rose for ever.
--
-- Each predicate below is fixed in code, so a partial index matches it exactly and stays small —
-- the same shape as `hold_sweep_idx` and `outbox_relay_idx`.
--
-- Written by hand because Prisma cannot express a partial index. On a database that already holds
-- rows these want CREATE INDEX CONCURRENTLY, which cannot run inside a migration's transaction;
-- see docs/runbooks/first-deployment.md.

-- `CheckoutsRepository.deleteClosed`: the daily clear-out of finished checkouts. The three
-- existing indexes lead with `device_key`, `client_address` or `organization_id`, so none of them
-- could be used for a scan by `updated_at`.
CREATE INDEX "checkout_cleanup_idx" ON "checkout" ("updated_at") WHERE "status" <> 'OPEN';

-- `CheckoutsRepository.organizationsWithOpenPayments`, run on every reconciliation tick: a
-- payment that started and never became an order. `payment_intent_id IS NOT NULL` is the selective
-- part, because most checkouts never reach payment at all.
CREATE INDEX "checkout_open_payment_idx" ON "checkout" ("payment_started_at")
  WHERE "payment_intent_id" IS NOT NULL;

-- `OutboxRetentionService`: deleting events already relayed. `outbox_relay_idx` is partial on
-- `published_at IS NULL`, which is the exact complement of this query, so it could never help.
CREATE INDEX "outbox_retention_idx" ON "outbox_event" ("created_at")
  WHERE "published_at" IS NOT NULL;
