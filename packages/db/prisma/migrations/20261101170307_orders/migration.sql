-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "hold_status" ADD VALUE 'CONVERTED';

-- AlterTable
ALTER TABLE "checkout" ADD COLUMN     "payment_intent_id" TEXT,
ADD COLUMN     "payment_started_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "webhook_event" ADD COLUMN     "object_id" TEXT;

-- CreateTable
CREATE TABLE "order" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "checkout_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'PAID',
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "subtotal_minor" INTEGER NOT NULL,
    "discount_minor" INTEGER NOT NULL,
    "buyer_fee_minor" INTEGER NOT NULL,
    "vat_minor" INTEGER NOT NULL,
    "total_minor" INTEGER NOT NULL,
    "platform_fee_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "fee_mode" TEXT NOT NULL,
    "vat_rate_bp" INTEGER NOT NULL,
    "pricing_version" INTEGER NOT NULL,
    "payment_intent_id" TEXT,
    "stripe_account_id" TEXT,
    "paid_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "name_snapshot" TEXT NOT NULL,
    "choice_names" TEXT[],
    "unit_price_minor" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "discount_minor" INTEGER NOT NULL,
    "buyer_fee_minor" INTEGER NOT NULL,
    "vat_rate_bp" INTEGER NOT NULL,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "order_checkout_id_key" ON "order"("checkout_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_code_key" ON "order"("code");

-- CreateIndex
CREATE UNIQUE INDEX "order_payment_intent_id_key" ON "order"("payment_intent_id");

-- CreateIndex
CREATE INDEX "order_organization_id_created_at_idx" ON "order"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "order_event_id_idx" ON "order"("event_id");

-- CreateIndex
CREATE INDEX "order_item_order_id_idx" ON "order_item"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "checkout_payment_intent_id_key" ON "checkout"("payment_intent_id");

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
