-- AlterTable
ALTER TABLE "event" ADD COLUMN     "publish_at" TIMESTAMPTZ,
ADD COLUMN     "publish_failed_at" TIMESTAMPTZ;

-- CreateIndex
CREATE INDEX "event_publish_at_idx" ON "event"("publish_at");
