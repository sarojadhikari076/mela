-- AlterEnum
ALTER TYPE "ledger_kind" ADD VALUE 'BOX_OFFICE_FEE_PAID';

-- CreateTable
CREATE TABLE "fee_payment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "sales" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "received_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fee_payment_organization_id_received_at_idx" ON "fee_payment"("organization_id", "received_at" DESC);

-- AddForeignKey
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Decision 470. A fee payment is money in: positive, of at least one sale, with the bank's word.
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_sales_positive" CHECK ("sales" > 0);
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "fee_payment" ADD CONSTRAINT "fee_payment_referenced"
  CHECK (length(btrim("reference")) >= 4);

-- Its ledger row adds back what the door fees took off, and names no order or payout: the memo
-- holds the reference and `source_key` the payment.
ALTER TABLE "ledger_entry" DROP CONSTRAINT "ledger_entry_sign";
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_sign" CHECK (
  CASE "kind"::text
    WHEN 'SALE_PROCEEDS' THEN "amount_minor" > 0
    WHEN 'BOX_OFFICE_FEE' THEN "amount_minor" < 0
    WHEN 'BOX_OFFICE_FEE_REVERSED' THEN "amount_minor" > 0
    WHEN 'BOX_OFFICE_FEE_PAID' THEN "amount_minor" > 0
    WHEN 'REFUND' THEN "amount_minor" < 0
    WHEN 'PAYOUT' THEN "amount_minor" < 0
    WHEN 'PAYOUT_RETURNED' THEN "amount_minor" > 0
    WHEN 'ADJUSTMENT' THEN "amount_minor" <> 0
    ELSE false
  END
);

ALTER TABLE "ledger_entry" DROP CONSTRAINT "ledger_entry_order_named";
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_order_named" CHECK (
  CASE
    WHEN "kind"::text IN ('PAYOUT', 'PAYOUT_RETURNED') THEN "payout_id" IS NOT NULL
    WHEN "kind"::text IN ('ADJUSTMENT', 'BOX_OFFICE_FEE_PAID') THEN true
    ELSE "order_id" IS NOT NULL
  END
);
