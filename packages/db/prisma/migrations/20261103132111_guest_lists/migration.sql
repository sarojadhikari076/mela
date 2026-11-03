-- CreateEnum
CREATE TYPE "order_kind" AS ENUM ('SALE', 'GUEST');

-- AlterTable
ALTER TABLE "order" ADD COLUMN     "guest_import_id" UUID,
ADD COLUMN     "guest_note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "kind" "order_kind" NOT NULL DEFAULT 'SALE',
ADD COLUMN     "send_email" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "checkout_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "guest_import" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "client_key" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "guests" INTEGER NOT NULL,
    "tickets" INTEGER NOT NULL,
    "skipped" INTEGER NOT NULL,
    "send_email" BOOLEAN NOT NULL,
    "actor_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_import_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guest_import_organization_id_idx" ON "guest_import"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_import_event_id_client_key_key" ON "guest_import"("event_id", "client_key");

-- CreateIndex
CREATE INDEX "order_event_id_kind_idx" ON "order"("event_id", "kind");

-- AddForeignKey
ALTER TABLE "guest_import" ADD CONSTRAINT "guest_import_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_guest_import_id_fkey" FOREIGN KEY ("guest_import_id") REFERENCES "guest_import"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand. Only a guest has no checkout, and a guest never carries money (doc 06).
ALTER TABLE "order" ADD CONSTRAINT "order_checkout_unless_guest"
  CHECK (kind = 'GUEST' OR checkout_id IS NOT NULL);
ALTER TABLE "order" ADD CONSTRAINT "order_guest_is_free"
  CHECK (kind = 'SALE' OR (total_minor = 0 AND payment_intent_id IS NULL));
ALTER TABLE "guest_import" ADD CONSTRAINT "guest_import_counts_valid"
  CHECK (guests >= 0 AND tickets >= 0 AND skipped >= 0);
