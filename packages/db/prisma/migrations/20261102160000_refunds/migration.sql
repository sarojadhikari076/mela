-- CreateEnum
CREATE TYPE "refund_status" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');
CREATE TYPE "refund_kind" AS ENUM ('FULL', 'ITEMS', 'AMOUNT');

-- AlterTable
ALTER TABLE "order"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "refunded_minor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "platform_fee_refunded_minor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "cancelled_at" TIMESTAMPTZ,
  ADD COLUMN "cancel_email_sent_at" TIMESTAMPTZ;

ALTER TABLE "order_item"
  ADD COLUMN "pool_ids" UUID[] DEFAULT ARRAY[]::UUID[],
  ADD COLUMN "refunded_quantity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "checkout_item" ADD COLUMN "pool_ids" UUID[] DEFAULT ARRAY[]::UUID[];

-- The final guards, as with pools: more can't go back than was paid or bought.
ALTER TABLE "order" ADD CONSTRAINT "order_refunded_within_total"
  CHECK (refunded_minor >= 0 AND refunded_minor <= total_minor);
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_refunded_within_quantity"
  CHECK (refunded_quantity >= 0 AND refunded_quantity <= quantity);

-- Orders from before this take their ticket's pools. Choices with their own stock aren't known.
UPDATE "order_item" item
SET pool_ids = coalesce(
  (SELECT array_agg(link.pool_id) FROM ticket_type_pool link WHERE link.ticket_type_id = item.ticket_type_id),
  ARRAY[]::UUID[]
);

-- CreateTable
CREATE TABLE "refund" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "client_key" UUID NOT NULL,
    "status" "refund_status" NOT NULL DEFAULT 'PENDING',
    "kind" "refund_kind" NOT NULL,
    "reason" TEXT NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "include_fees" BOOLEAN NOT NULL,
    "return_to_sale" BOOLEAN NOT NULL,
    "ticket_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "items" JSONB NOT NULL DEFAULT '[]',
    "stripe_refund_id" TEXT,
    "failure_reason" TEXT,
    "actor_name" TEXT NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "notice_sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "refund_amount_positive" CHECK (amount_minor > 0)
);

CREATE UNIQUE INDEX "refund_stripe_refund_id_key" ON "refund"("stripe_refund_id");
CREATE UNIQUE INDEX "refund_order_id_client_key_key" ON "refund"("order_id", "client_key");
CREATE INDEX "refund_organization_id_idx" ON "refund"("organization_id");
-- What the sweeper reads, which is almost always nothing.
CREATE INDEX "refund_pending_idx" ON "refund"("created_at") WHERE status = 'PENDING';

ALTER TABLE "refund" ADD CONSTRAINT "refund_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
