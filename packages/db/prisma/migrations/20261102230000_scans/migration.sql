-- CreateTable
CREATE TABLE "scan" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "occurrence_id" UUID NOT NULL,
    "result" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "actor_name" TEXT NOT NULL,
    "voided_at" TIMESTAMPTZ,
    "voided_by_name" TEXT,
    "scanned_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "scan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scan_ticket_id_idx" ON "scan"("ticket_id");

-- CreateIndex
CREATE INDEX "scan_event_id_result_idx" ON "scan"("event_id", "result");

-- CreateIndex
CREATE INDEX "scan_organization_id_idx" ON "scan"("organization_id");

-- AddForeignKey
ALTER TABLE "scan" ADD CONSTRAINT "scan_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Doc 06: online, this is what makes double admission impossible.
CREATE UNIQUE INDEX "one_admission_per_ticket" ON "scan" ("ticket_id", "occurrence_id")
  WHERE "result" = 'ADMITTED' AND "voided_at" IS NULL;
