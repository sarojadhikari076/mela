-- CreateEnum
CREATE TYPE "CheckoutStatus" AS ENUM ('OPEN', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- CreateTable
CREATE TABLE "checkout" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "client_key" UUID NOT NULL,
    "status" "CheckoutStatus" NOT NULL DEFAULT 'OPEN',
    "first_name" TEXT NOT NULL DEFAULT '',
    "last_name" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "age_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "minimum_age" INTEGER,
    "currency" CHAR(3) NOT NULL,
    "fee_mode" TEXT NOT NULL,
    "vat_rate_bp" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "checkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkout_item" (
    "id" UUID NOT NULL,
    "checkout_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "choice_ids" UUID[],
    "choice_names" TEXT[],

    CONSTRAINT "checkout_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checkout_organization_id_idx" ON "checkout"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "checkout_event_id_client_key_key" ON "checkout"("event_id", "client_key");

-- CreateIndex
CREATE INDEX "checkout_item_checkout_id_idx" ON "checkout_item"("checkout_id");

-- AddForeignKey
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkout_item" ADD CONSTRAINT "checkout_item_checkout_id_fkey" FOREIGN KEY ("checkout_id") REFERENCES "checkout"("id") ON DELETE CASCADE ON UPDATE CASCADE;
