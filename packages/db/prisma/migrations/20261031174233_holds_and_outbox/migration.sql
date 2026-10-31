-- CreateEnum
CREATE TYPE "hold_status" AS ENUM ('ACTIVE', 'RELEASED', 'EXPIRED');

-- CreateTable
CREATE TABLE "hold" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "pool_id" UUID NOT NULL,
    "checkout_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "hold_status" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "hold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_event" (
    "id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ,

    CONSTRAINT "outbox_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hold_checkout_id_idx" ON "hold"("checkout_id");

-- CreateIndex
CREATE INDEX "hold_pool_id_idx" ON "hold"("pool_id");

-- CreateIndex
CREATE INDEX "hold_organization_id_idx" ON "hold"("organization_id");

-- AddForeignKey
ALTER TABLE "hold" ADD CONSTRAINT "hold_pool_id_event_id_organization_id_fkey" FOREIGN KEY ("pool_id", "event_id", "organization_id") REFERENCES "inventory_pool"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma can't express these.
ALTER TABLE "hold" ADD CONSTRAINT "hold_quantity_positive" CHECK ("quantity" > 0);

-- A repeated request can't hold the same capacity twice.
CREATE UNIQUE INDEX "one_active_hold_per_checkout_pool"
  ON "hold" ("checkout_id", "pool_id")
  WHERE "status" = 'ACTIVE';

-- These stay small, because finished rows drop out. See docs/06-domain-model.md.
CREATE INDEX "hold_sweep_idx" ON "hold" ("expires_at") WHERE "status" = 'ACTIVE';
CREATE INDEX "outbox_relay_idx" ON "outbox_event" ("created_at") WHERE "published_at" IS NULL;
