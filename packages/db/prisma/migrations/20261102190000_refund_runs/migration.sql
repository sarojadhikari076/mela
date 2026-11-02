-- CreateEnum
CREATE TYPE "refund_run_status" AS ENUM ('RUNNING', 'FINISHED');

-- CreateTable
CREATE TABLE "refund_run" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "status" "refund_run_status" NOT NULL DEFAULT 'RUNNING',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "started_by_name" TEXT NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refund_run_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "refund_run_event_id_key" ON "refund_run"("event_id");
CREATE INDEX "refund_run_organization_id_idx" ON "refund_run"("organization_id");
CREATE INDEX "refund_run_status_idx" ON "refund_run"("status");

-- AlterTable
ALTER TABLE "refund" ADD COLUMN "run_id" UUID, ADD COLUMN "run_attempt" INTEGER;
CREATE INDEX "refund_run_id_idx" ON "refund"("run_id");
ALTER TABLE "refund" ADD CONSTRAINT "refund_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "refund_run"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
