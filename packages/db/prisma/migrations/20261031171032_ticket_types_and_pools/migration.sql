-- CreateEnum
CREATE TYPE "ticket_kind" AS ENUM ('PAID', 'FREE', 'DONATION');

-- CreateEnum
CREATE TYPE "fee_mode" AS ENUM ('ABSORB', 'PASS_ON');

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "fee_mode" "fee_mode" NOT NULL DEFAULT 'PASS_ON';

-- CreateTable
CREATE TABLE "ticket_type" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" "ticket_kind" NOT NULL,
    "price_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ticket_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_type_pool" (
    "ticket_type_id" UUID NOT NULL,
    "pool_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "ticket_type_pool_pkey" PRIMARY KEY ("ticket_type_id","pool_id")
);

-- CreateTable
CREATE TABLE "inventory_pool" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "held" INTEGER NOT NULL DEFAULT 0,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "inventory_pool_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_type_event_id_idx" ON "ticket_type"("event_id");

-- CreateIndex
CREATE INDEX "ticket_type_organization_id_idx" ON "ticket_type"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_type_id_event_id_organization_id_key" ON "ticket_type"("id", "event_id", "organization_id");

-- CreateIndex
CREATE INDEX "ticket_type_pool_pool_id_idx" ON "ticket_type_pool"("pool_id");

-- CreateIndex
CREATE INDEX "ticket_type_pool_organization_id_idx" ON "ticket_type_pool"("organization_id");

-- CreateIndex
CREATE INDEX "inventory_pool_event_id_idx" ON "inventory_pool"("event_id");

-- CreateIndex
CREATE INDEX "inventory_pool_organization_id_idx" ON "inventory_pool"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_pool_id_event_id_organization_id_key" ON "inventory_pool"("id", "event_id", "organization_id");

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type_pool" ADD CONSTRAINT "ticket_type_pool_ticket_type_id_event_id_organization_id_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type_pool" ADD CONSTRAINT "ticket_type_pool_pool_id_event_id_organization_id_fkey" FOREIGN KEY ("pool_id", "event_id", "organization_id") REFERENCES "inventory_pool"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_pool" ADD CONSTRAINT "inventory_pool_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma can't express these. pool_not_oversold is the final guard against overselling.
ALTER TABLE "inventory_pool"
  ADD CONSTRAINT "pool_capacity_not_negative" CHECK ("capacity" >= 0),
  ADD CONSTRAINT "pool_held_not_negative" CHECK ("held" >= 0),
  ADD CONSTRAINT "pool_sold_not_negative" CHECK ("sold" >= 0),
  ADD CONSTRAINT "pool_not_oversold" CHECK ("held" + "sold" <= "capacity");

ALTER TABLE "ticket_type"
  ADD CONSTRAINT "ticket_type_price_not_negative" CHECK ("price_minor" >= 0),
  ADD CONSTRAINT "ticket_type_free_has_no_price" CHECK ("kind" <> 'FREE' OR "price_minor" = 0);
