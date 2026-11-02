-- AlterTable
ALTER TABLE "promo_code" ADD COLUMN     "batch_name" TEXT;

-- CreateIndex
CREATE INDEX "promo_code_event_id_batch_name_idx" ON "promo_code"("event_id", "batch_name");
