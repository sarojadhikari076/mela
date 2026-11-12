-- The refunds-owed notice (decision 566) used to find out whether it had been sent by looking in the
-- outbox, which retention empties after a week. This is its own record: the time it was written.
ALTER TABLE "event" ADD COLUMN "refunds_owed_notified_at" TIMESTAMPTZ;
