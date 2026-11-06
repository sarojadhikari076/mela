-- Five tables carried `organization_id` or `event_id` with no foreign key to the parent, while
-- their siblings had the composite key doc 06 mandates. Nothing stopped a row naming one tenant's
-- order and another tenant's organization. Every copy is correct today, so there is nothing to
-- backfill, and a wrong pair from here on is refused by the database rather than by a query.
--
-- The single-column keys are dropped and replaced, so each child points at (id, organization_id).
-- `occurrence` also gains the `starts_at` index the public front page needs, which scanned every
-- occurrence on the platform without it.

-- DropForeignKey
ALTER TABLE "issue" DROP CONSTRAINT "issue_order_id_fkey";

-- DropForeignKey
ALTER TABLE "order_answer" DROP CONSTRAINT "order_answer_order_id_fkey";

-- DropForeignKey
ALTER TABLE "order_event" DROP CONSTRAINT "order_event_order_id_fkey";

-- DropForeignKey
ALTER TABLE "refund" DROP CONSTRAINT "refund_order_id_fkey";

-- DropForeignKey
ALTER TABLE "scan" DROP CONSTRAINT "scan_ticket_id_fkey";

-- DropIndex
DROP INDEX "refund_run_event_id_key";

-- CreateIndex
CREATE INDEX "occurrence_starts_at_idx" ON "occurrence"("starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "occurrence_id_event_id_organization_id_key" ON "occurrence"("id", "event_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_id_organization_id_key" ON "order"("id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "refund_run_event_id_organization_id_key" ON "refund_run"("event_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_id_organization_id_key" ON "ticket"("id", "organization_id");

-- AddForeignKey
ALTER TABLE "scan" ADD CONSTRAINT "scan_ticket_id_organization_id_fkey" FOREIGN KEY ("ticket_id", "organization_id") REFERENCES "ticket"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan" ADD CONSTRAINT "scan_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan" ADD CONSTRAINT "scan_occurrence_id_event_id_organization_id_fkey" FOREIGN KEY ("occurrence_id", "event_id", "organization_id") REFERENCES "occurrence"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_answer" ADD CONSTRAINT "order_answer_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_answer" ADD CONSTRAINT "order_answer_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_run" ADD CONSTRAINT "refund_run_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

