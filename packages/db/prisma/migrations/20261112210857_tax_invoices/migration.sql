-- CreateEnum
CREATE TYPE "invoice_kind" AS ENUM ('TAX_INVOICE', 'INVOICE');

-- CreateTable
CREATE TABLE "invoice_sequence" (
    "organization_id" UUID NOT NULL,
    "fiscal_year" TEXT NOT NULL,
    "last_number" INTEGER NOT NULL,

    CONSTRAINT "invoice_sequence_pkey" PRIMARY KEY ("organization_id","fiscal_year")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "fiscal_year" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "kind" "invoice_kind" NOT NULL,
    "seller_name" TEXT NOT NULL,
    "seller_tax_number" TEXT NOT NULL,
    "buyer_name" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "tickets_minor" INTEGER NOT NULL,
    "vat_rate_bp" INTEGER NOT NULL,
    "vat_minor" INTEGER NOT NULL,
    "fees_minor" INTEGER NOT NULL,
    "total_minor" INTEGER NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoice_organization_id_fiscal_year_number_key" ON "invoice"("organization_id", "fiscal_year", "number");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_order_id_organization_id_key" ON "invoice"("order_id", "organization_id");

-- AddForeignKey
ALTER TABLE "invoice_sequence" ADD CONSTRAINT "invoice_sequence_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Decision 468. A fiscal year is Nepal's, written as Nepal writes it: "2083/84".
ALTER TABLE "invoice_sequence" ADD CONSTRAINT "invoice_sequence_fiscal_year"
  CHECK ("fiscal_year" ~ '^[0-9]{4}/[0-9]{2}$');
ALTER TABLE "invoice_sequence" ADD CONSTRAINT "invoice_sequence_positive"
  CHECK ("last_number" > 0);
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_fiscal_year"
  CHECK ("fiscal_year" ~ '^[0-9]{4}/[0-9]{2}$');
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_number_positive" CHECK ("number" > 0);
-- Issued under a PAN, which is nine digits.
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_seller_pan" CHECK ("seller_tax_number" ~ '^[0-9]{9}$');
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$');
-- The VAT is inside the tickets, and the buyer paid the tickets and Mela's fees, nothing else.
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_amounts"
  CHECK ("tickets_minor" >= 0 AND "vat_minor" >= 0 AND "vat_minor" <= "tickets_minor"
    AND "fees_minor" >= 0 AND "total_minor" = "tickets_minor" + "fees_minor");
-- A tax invoice shows VAT; an invoice under a PAN alone charges none.
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_kind_matches_vat"
  CHECK (("kind" = 'TAX_INVOICE') = ("vat_rate_bp" > 0) AND ("vat_rate_bp" > 0 OR "vat_minor" = 0));

-- Append-only: an issued invoice is put right by a credit note, never by changing it.
CREATE FUNCTION "invoice_is_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'invoice is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "invoice_no_changes"
  BEFORE UPDATE OR DELETE ON "invoice"
  FOR EACH ROW EXECUTE FUNCTION "invoice_is_append_only"();

CREATE TRIGGER "invoice_no_truncate"
  BEFORE TRUNCATE ON "invoice"
  FOR EACH STATEMENT EXECUTE FUNCTION "invoice_is_append_only"();
