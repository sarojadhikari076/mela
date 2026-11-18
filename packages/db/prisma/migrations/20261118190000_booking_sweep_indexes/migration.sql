-- The palace sweeps read across every venue, so each needs an index it can lead with (decision
-- 739). Owned by bookings.

-- CreateIndex
CREATE INDEX "booking_instalment_due_on_idx" ON "booking_instalment"("due_on");

-- ---- Hand-written: what Prisma can't say -----------------------------------------------------

-- The completion sweep's confirmed bookings past their day.
CREATE INDEX "booking_confirmed_date_idx" ON "booking" ("date", "id") WHERE "status" = 'CONFIRMED';
