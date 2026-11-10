-- Closes what a read of the whole schema found. Nothing here changes a row.
--
-- Written by hand: Prisma would rename an enum by dropping `checkout.status` and adding it again,
-- and it cannot express a CHECK. On a database that already holds many rows the three plain
-- indexes want CREATE INDEX CONCURRENTLY, which cannot run inside a migration's transaction; see
-- docs/runbooks/first-deployment.md.

-- 1. Four foreign keys named a parent by id alone, so a row could point at another tenant's gate,
--    refund run, guest import or order. Each now carries the tenant, as doc 06 says every one does.

CREATE UNIQUE INDEX "gate_id_event_id_organization_id_key" ON "gate"("id", "event_id", "organization_id");
CREATE UNIQUE INDEX "guest_import_id_event_id_organization_id_key" ON "guest_import"("id", "event_id", "organization_id");
CREATE UNIQUE INDEX "refund_run_id_event_id_organization_id_key" ON "refund_run"("id", "event_id", "organization_id");

ALTER TABLE "scan" DROP CONSTRAINT "scan_gate_id_fkey";
ALTER TABLE "scan" ADD CONSTRAINT "scan_gate_id_event_id_organization_id_fkey" FOREIGN KEY ("gate_id", "event_id", "organization_id") REFERENCES "gate"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "order" DROP CONSTRAINT "order_guest_import_id_fkey";
ALTER TABLE "order" ADD CONSTRAINT "order_guest_import_id_event_id_organization_id_fkey" FOREIGN KEY ("guest_import_id", "event_id", "organization_id") REFERENCES "guest_import"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "ticket" DROP CONSTRAINT "ticket_order_id_fkey";
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "refund" DROP CONSTRAINT "refund_run_id_fkey";
ALTER TABLE "refund" ADD CONSTRAINT "refund_run_id_event_id_organization_id_fkey" FOREIGN KEY ("run_id", "event_id", "organization_id") REFERENCES "refund_run"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- 2. Two columns the code filters on had no index that leads with them.

-- `RefundRunsRepository`: counting and listing one event's refunds on every step of a run.
CREATE INDEX "refund_event_id_status_idx" ON "refund"("event_id", "status");

-- `IssuesRepository.link`: clearing whatever else pointed at an issue, and the SET NULL on delete.
CREATE INDEX "issue_related_issue_id_idx" ON "issue"("related_issue_id");

-- A descending index on a primary key adds nothing: PostgreSQL reads the key's own index backwards.
DROP INDEX "platform_audit_entry_id_idx";

-- 3. Three text columns held a fixed vocabulary that only TypeScript knew. The lists are
--    SCAN_OUTCOMES in packages/contracts and WebhookEventStatus in the payments module; a new
--    value needs a migration, exactly as a new enum value would.

ALTER TABLE "scan"
  ADD CONSTRAINT "scan_result_known" CHECK ("result" IN ('ADMITTED', 'ALREADY_ADMITTED', 'VOID', 'WRONG_EVENT', 'WRONG_GATE', 'NOT_VALID', 'EVENT_CANCELLED', 'OUTSIDE_WINDOW')),
  ADD CONSTRAINT "scan_method_known" CHECK ("method" IN ('QR', 'MANUAL'));

ALTER TABLE "webhook_event"
  ADD CONSTRAINT "webhook_event_status_known" CHECK ("status" IN ('RECEIVED', 'PROCESSED', 'IGNORED'));

-- 4. The one enum that kept Prisma's PascalCase name while every other is snake_case.
ALTER TYPE "CheckoutStatus" RENAME TO "checkout_status";
