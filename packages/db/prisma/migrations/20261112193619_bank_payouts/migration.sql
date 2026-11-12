-- CreateEnum
CREATE TYPE "bank_payout_status" AS ENUM ('REQUESTED', 'APPROVED', 'SENT', 'PAID', 'FAILED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ledger_kind" ADD VALUE 'PAYOUT';
ALTER TYPE "ledger_kind" ADD VALUE 'PAYOUT_RETURNED';

-- AlterTable
ALTER TABLE "ledger_entry" ADD COLUMN     "payout_id" UUID;

-- CreateTable
CREATE TABLE "payout" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "status" "bank_payout_status" NOT NULL DEFAULT 'REQUESTED',
    "bank_name" TEXT NOT NULL,
    "bank_branch" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "account_number_sealed" TEXT NOT NULL,
    "account_number_last4" TEXT NOT NULL,
    "requested_by_name" TEXT NOT NULL,
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_by_name" TEXT,
    "approved_at" TIMESTAMPTZ,
    "sent_at" TIMESTAMPTZ,
    "paid_at" TIMESTAMPTZ,
    "bank_reference" TEXT,
    "failed_at" TIMESTAMPTZ,
    "failure_reason" TEXT,
    "cancelled_at" TIMESTAMPTZ,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "payout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payout_organization_id_requested_at_idx" ON "payout"("organization_id", "requested_at" DESC);

-- CreateIndex
CREATE INDEX "payout_status_requested_at_idx" ON "payout"("status", "requested_at");

-- CreateIndex
CREATE UNIQUE INDEX "payout_id_organization_id_key" ON "payout"("id", "organization_id");

-- AddForeignKey
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_payout_id_organization_id_fkey" FOREIGN KEY ("payout_id", "organization_id") REFERENCES "payout"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payout" ADD CONSTRAINT "payout_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Decision 466. Each kind's sign, compared as text since two values are new in this migration.
ALTER TABLE "ledger_entry" DROP CONSTRAINT "ledger_entry_sign";
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_sign" CHECK (
  CASE "kind"::text
    WHEN 'SALE_PROCEEDS' THEN "amount_minor" > 0
    WHEN 'BOX_OFFICE_FEE' THEN "amount_minor" < 0
    WHEN 'BOX_OFFICE_FEE_REVERSED' THEN "amount_minor" > 0
    WHEN 'REFUND' THEN "amount_minor" < 0
    WHEN 'PAYOUT' THEN "amount_minor" < 0
    WHEN 'PAYOUT_RETURNED' THEN "amount_minor" > 0
    WHEN 'ADJUSTMENT' THEN "amount_minor" <> 0
    ELSE false
  END
);

-- A payout's rows name their payout, everything else but an adjustment names its order.
ALTER TABLE "ledger_entry" DROP CONSTRAINT "ledger_entry_order_named";
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_order_named" CHECK (
  CASE
    WHEN "kind"::text IN ('PAYOUT', 'PAYOUT_RETURNED') THEN "payout_id" IS NOT NULL
    WHEN "kind"::text = 'ADJUSTMENT' THEN true
    ELSE "order_id" IS NOT NULL
  END
);

ALTER TABLE "payout" ADD CONSTRAINT "payout_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "payout" ADD CONSTRAINT "payout_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$');
-- Each state carries what made it so.
ALTER TABLE "payout" ADD CONSTRAINT "payout_state_recorded" CHECK (
  CASE "status"
    WHEN 'REQUESTED' THEN true
    WHEN 'APPROVED' THEN "approved_at" IS NOT NULL
    WHEN 'SENT' THEN "approved_at" IS NOT NULL AND "sent_at" IS NOT NULL
    WHEN 'PAID' THEN "sent_at" IS NOT NULL AND "paid_at" IS NOT NULL AND "bank_reference" IS NOT NULL
    WHEN 'FAILED' THEN "failed_at" IS NOT NULL AND "failure_reason" IS NOT NULL
    WHEN 'CANCELLED' THEN "cancelled_at" IS NOT NULL
  END
);
