-- CreateEnum
CREATE TYPE "promo_discount_type" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "promo_redemption_status" AS ENUM ('HELD', 'CONFIRMED', 'RELEASED');

-- CreateTable
CREATE TABLE "promo_code" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "discount_type" "promo_discount_type" NOT NULL,
    "value" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "starts_at" TIMESTAMPTZ,
    "ends_at" TIMESTAMPTZ,
    "max_uses" INTEGER,
    "max_per_customer" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "used" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "promo_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_code_ticket" (
    "promo_code_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "promo_code_ticket_pkey" PRIMARY KEY ("promo_code_id","ticket_type_id")
);

-- CreateTable
CREATE TABLE "promo_redemption" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "promo_code_id" UUID NOT NULL,
    "checkout_id" UUID NOT NULL,
    "customer_hash" TEXT NOT NULL,
    "status" "promo_redemption_status" NOT NULL DEFAULT 'HELD',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "promo_redemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "promo_code_organization_id_idx" ON "promo_code"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "promo_code_event_id_code_key" ON "promo_code"("event_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "promo_code_id_event_id_organization_id_key" ON "promo_code"("id", "event_id", "organization_id");

-- CreateIndex
CREATE INDEX "promo_code_ticket_ticket_type_id_idx" ON "promo_code_ticket"("ticket_type_id");

-- CreateIndex
CREATE INDEX "promo_code_ticket_organization_id_idx" ON "promo_code_ticket"("organization_id");

-- CreateIndex
CREATE INDEX "promo_redemption_promo_code_id_customer_hash_idx" ON "promo_redemption"("promo_code_id", "customer_hash");

-- CreateIndex
CREATE INDEX "promo_redemption_checkout_id_idx" ON "promo_redemption"("checkout_id");

-- CreateIndex
CREATE INDEX "promo_redemption_organization_id_idx" ON "promo_redemption"("organization_id");

-- AddForeignKey
ALTER TABLE "promo_code" ADD CONSTRAINT "promo_code_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_code_ticket" ADD CONSTRAINT "promo_code_ticket_promo_code_id_event_id_organization_id_fkey" FOREIGN KEY ("promo_code_id", "event_id", "organization_id") REFERENCES "promo_code"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_code_ticket" ADD CONSTRAINT "promo_code_ticket_ticket_type_id_event_id_organization_id_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemption" ADD CONSTRAINT "promo_redemption_promo_code_id_event_id_organization_id_fkey" FOREIGN KEY ("promo_code_id", "event_id", "organization_id") REFERENCES "promo_code"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The final guards, as `pool_not_oversold` is for inventory. See rule 3 in doc 00.
ALTER TABLE "promo_code"
  ADD CONSTRAINT "promo_code_uses_within_limit" CHECK ("max_uses" IS NULL OR "used" <= "max_uses"),
  ADD CONSTRAINT "promo_code_uses_not_negative" CHECK ("used" >= 0),
  ADD CONSTRAINT "promo_code_value_positive" CHECK ("value" > 0),
  ADD CONSTRAINT "promo_code_percent_at_most_whole" CHECK ("discount_type" <> 'PERCENT' OR "value" <= 10000);

-- One live use per checkout, even for two parallel requests. Prisma can't express this.
CREATE UNIQUE INDEX "promo_redemption_one_live_idx" ON "promo_redemption" ("checkout_id") WHERE "status" <> 'RELEASED';
