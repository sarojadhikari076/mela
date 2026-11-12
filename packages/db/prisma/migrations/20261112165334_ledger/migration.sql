-- CreateEnum
CREATE TYPE "ledger_kind" AS ENUM ('SALE_PROCEEDS', 'BOX_OFFICE_FEE', 'BOX_OFFICE_FEE_REVERSED', 'ADJUSTMENT');

-- CreateTable
CREATE TABLE "ledger_entry" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "kind" "ledger_kind" NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "order_id" UUID,
    "source_key" TEXT NOT NULL,
    "memo" TEXT NOT NULL DEFAULT '',
    "actor_id" UUID,
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entry_source_key_key" ON "ledger_entry"("source_key");

-- CreateIndex
CREATE INDEX "ledger_entry_organization_id_currency_occurred_at_id_idx" ON "ledger_entry"("organization_id", "currency", "occurred_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "ledger_entry_order_id_idx" ON "ledger_entry"("order_id");

-- AddForeignKey
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Decision 463. What each kind may be, so a sign error can't be written by any code path.
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_sign" CHECK (
  CASE "kind"
    WHEN 'SALE_PROCEEDS' THEN "amount_minor" > 0
    WHEN 'BOX_OFFICE_FEE' THEN "amount_minor" < 0
    WHEN 'BOX_OFFICE_FEE_REVERSED' THEN "amount_minor" > 0
    WHEN 'ADJUSTMENT' THEN "amount_minor" <> 0
    ELSE false
  END
);

-- Every row but an adjustment is about an order, and an adjustment says why and who.
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_order_named"
  CHECK ("kind" = 'ADJUSTMENT' OR "order_id" IS NOT NULL);
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_adjustment_explained"
  CHECK ("kind" <> 'ADJUSTMENT' OR (length(btrim("memo")) > 0 AND "actor_id" IS NOT NULL));
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_currency_code"
  CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_source_kind"
  CHECK ("source_key" LIKE "kind"::text || ':%');

-- Append-only, like the platform log: a balance is the sum of the rows, so a row never changes.
CREATE FUNCTION "ledger_entry_is_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entry is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ledger_entry_no_changes"
  BEFORE UPDATE OR DELETE ON "ledger_entry"
  FOR EACH ROW EXECUTE FUNCTION "ledger_entry_is_append_only"();

CREATE TRIGGER "ledger_entry_no_truncate"
  BEFORE TRUNCATE ON "ledger_entry"
  FOR EACH STATEMENT EXECUTE FUNCTION "ledger_entry_is_append_only"();

-- What is already owed, written as the code now writes it. A rupee order Mela collected has a
-- provider and no account of the organiser's; a box office sale owes its fee until settled, and a
-- cancelled one gives it back.
INSERT INTO "ledger_entry"
  ("id", "organization_id", "currency", "kind", "amount_minor", "order_id", "source_key", "occurred_at")
SELECT gen_random_uuid(), o."organization_id", o."currency", 'SALE_PROCEEDS',
  o."total_minor" - o."platform_fee_minor", o."id", 'SALE_PROCEEDS:' || o."id", o."paid_at"
FROM "order" o
WHERE o."kind" = 'SALE' AND o."payment_provider" IS NOT NULL AND o."payment_account_id" IS NULL
  AND o."total_minor" > o."platform_fee_minor";

INSERT INTO "ledger_entry"
  ("id", "organization_id", "currency", "kind", "amount_minor", "order_id", "source_key", "occurred_at")
SELECT gen_random_uuid(), o."organization_id", o."currency", 'BOX_OFFICE_FEE',
  -o."platform_fee_minor", o."id", 'BOX_OFFICE_FEE:' || o."id", o."paid_at"
FROM "order" o
WHERE o."kind" = 'BOX_OFFICE' AND o."platform_fee_minor" > 0;

INSERT INTO "ledger_entry"
  ("id", "organization_id", "currency", "kind", "amount_minor", "order_id", "source_key", "occurred_at")
SELECT gen_random_uuid(), o."organization_id", o."currency", 'BOX_OFFICE_FEE_REVERSED',
  o."platform_fee_minor", o."id", 'BOX_OFFICE_FEE_REVERSED:' || o."id",
  coalesce(o."cancelled_at", o."paid_at")
FROM "order" o
WHERE o."kind" = 'BOX_OFFICE' AND o."platform_fee_minor" > 0 AND o."status" = 'CANCELLED';
