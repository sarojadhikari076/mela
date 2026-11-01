-- CreateEnum
CREATE TYPE "issued_ticket_status" AS ENUM ('RESERVED', 'VALID', 'VOID');

-- AlterTable
ALTER TABLE "checkout_item" ADD COLUMN     "item_type" TEXT NOT NULL DEFAULT 'ADMISSION';

-- AlterTable
ALTER TABLE "order" ADD COLUMN     "email_sent_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "order_item" ADD COLUMN     "item_type" TEXT NOT NULL DEFAULT 'ADMISSION';

-- CreateTable
CREATE TABLE "ticket" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "manual_code" TEXT NOT NULL,
    "key_id" TEXT NOT NULL,
    "status" "issued_ticket_status" NOT NULL DEFAULT 'VALID',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_order_id_idx" ON "ticket"("order_id");

-- CreateIndex
CREATE INDEX "ticket_organization_id_idx" ON "ticket"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_order_item_id_position_key" ON "ticket"("order_item_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_event_id_manual_code_key" ON "ticket"("event_id", "manual_code");

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
