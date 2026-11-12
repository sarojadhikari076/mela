-- AlterEnum
ALTER TYPE "ledger_kind" ADD VALUE 'REFUND';

-- AlterTable
ALTER TABLE "refund" ADD COLUMN     "by_hand" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hand_reference" TEXT,
ADD COLUMN     "handled_at" TIMESTAMPTZ,
ADD COLUMN     "handled_by_name" TEXT;

-- CreateIndex
CREATE INDEX "refund_by_hand_status_created_at_idx" ON "refund"("by_hand", "status", "created_at");

-- Decision 465. The sign of a refund's row, compared as text: a value added to an enum can't be
-- used as one in the transaction that added it.
ALTER TABLE "ledger_entry" DROP CONSTRAINT "ledger_entry_sign";
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_sign" CHECK (
  CASE "kind"::text
    WHEN 'SALE_PROCEEDS' THEN "amount_minor" > 0
    WHEN 'BOX_OFFICE_FEE' THEN "amount_minor" < 0
    WHEN 'BOX_OFFICE_FEE_REVERSED' THEN "amount_minor" > 0
    WHEN 'REFUND' THEN "amount_minor" < 0
    WHEN 'ADJUSTMENT' THEN "amount_minor" <> 0
    ELSE false
  END
);

-- A refund marked sent by hand names the wallet's reference for it, and who said so.
ALTER TABLE "refund" ADD CONSTRAINT "refund_sent_by_hand_named"
  CHECK ("hand_reference" IS NULL OR ("by_hand" AND "handled_by_name" IS NOT NULL AND "handled_at" IS NOT NULL));
