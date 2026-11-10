-- The refund sweeper took the oldest pending refunds first, every minute. One it could not settle,
-- such as a refund on an account that has since disconnected, was therefore first again next
-- time, and fifty of them filled the batch for good. Recording each attempt lets the sweeper take
-- the least recently tried first.
ALTER TABLE "refund" ADD COLUMN "swept_at" TIMESTAMPTZ;

-- The sweep's own index led with created_at, which the new order no longer follows.
DROP INDEX "refund_pending_idx";
CREATE INDEX "refund_pending_idx" ON "refund" ("swept_at" NULLS FIRST, "created_at") WHERE status = 'PENDING';
