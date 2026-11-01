-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "vat_number" TEXT,
ADD COLUMN     "vat_rate_bp" INTEGER NOT NULL DEFAULT 0;

-- No number means not registered, and then no order can be charged VAT.
ALTER TABLE "organization" ADD CONSTRAINT "organization_vat_rate_valid"
    CHECK ("vat_rate_bp" BETWEEN 0 AND 10000 AND ("vat_number" IS NOT NULL OR "vat_rate_bp" = 0));
