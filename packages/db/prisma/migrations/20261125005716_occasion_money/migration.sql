-- K1.6 (doc 24, decision 1111): a function's vendors added by hand, what the family agreed and
-- paid them, and its budget by category. A record the family keeps; Mela moves none of it (1088).

-- CreateEnum
CREATE TYPE "vendor_payment_method" AS ENUM ('CASH', 'BANK', 'WALLET', 'CHEQUE', 'OTHER');

-- CreateTable
CREATE TABLE "occasion_vendor" (
    "id" UUID NOT NULL,
    "occasion_id" UUID NOT NULL,
    "category" "vendor_category" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "agreed_minor" BIGINT,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "occasion_vendor_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "occasion_vendor_named" CHECK ("name" <> ''),
    CONSTRAINT "occasion_vendor_phone_e164" CHECK ("phone" = '' OR "phone" ~ '^\+[1-9][0-9]{6,14}$'),
    -- Paisa, up to Rs 100 crore, as the function's own budget.
    CONSTRAINT "occasion_vendor_agreed_in_range" CHECK ("agreed_minor" IS NULL OR "agreed_minor" BETWEEN 0 AND 100000000000)
);

-- CreateTable
CREATE TABLE "vendor_payment" (
    "id" UUID NOT NULL,
    "occasion_id" UUID NOT NULL,
    "vendor_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "paid_on" DATE NOT NULL,
    "method" "vendor_payment_method" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vendor_payment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendor_payment_amount_in_range" CHECK ("amount_minor" BETWEEN 1 AND 100000000000)
);

-- CreateTable
CREATE TABLE "budget_line" (
    "occasion_id" UUID NOT NULL,
    "category" "vendor_category" NOT NULL,
    "planned_minor" BIGINT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "budget_line_pkey" PRIMARY KEY ("occasion_id","category"),
    CONSTRAINT "budget_line_planned_in_range" CHECK ("planned_minor" BETWEEN 0 AND 100000000000)
);

-- CreateIndex
CREATE INDEX "occasion_vendor_occasion_id_idx" ON "occasion_vendor"("occasion_id");

-- CreateIndex
CREATE UNIQUE INDEX "occasion_vendor_id_occasion_id_key" ON "occasion_vendor"("id", "occasion_id");

-- CreateIndex
CREATE INDEX "vendor_payment_vendor_id_idx" ON "vendor_payment"("vendor_id");

-- CreateIndex
CREATE INDEX "vendor_payment_occasion_id_idx" ON "vendor_payment"("occasion_id");

-- AddForeignKey
ALTER TABLE "occasion_vendor" ADD CONSTRAINT "occasion_vendor_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payment" ADD CONSTRAINT "vendor_payment_vendor_fkey" FOREIGN KEY ("vendor_id", "occasion_id") REFERENCES "occasion_vendor"("id", "occasion_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_line" ADD CONSTRAINT "budget_line_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
