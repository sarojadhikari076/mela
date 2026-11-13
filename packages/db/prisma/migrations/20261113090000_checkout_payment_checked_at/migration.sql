-- Reconciliation asked about the oldest payments first, so 200 that never settle (an ambiguous
-- wallet answer, an account Mela lost) kept every newer one out of the batch for good. This is
-- when each was last asked about, so a run takes the ones that have waited longest.
ALTER TABLE "checkout" ADD COLUMN "payment_checked_at" TIMESTAMPTZ;
