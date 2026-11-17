-- P1g: changes after a booking is agreed (doc 22; decisions 707 to 710). Owned by bookings.

-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "cancel_keep_bp" INTEGER,
ADD COLUMN     "cancel_kept_minor" INTEGER,
ADD COLUMN     "cancel_refund_minor" INTEGER,
ADD COLUMN     "cancel_unpaid_minor" INTEGER;

-- ---- Hand-written: what Prisma can't say -----------------------------------------------------

-- A cancellation's settlement is whole or absent, and only on a cancelled booking.
ALTER TABLE "booking"
  ADD CONSTRAINT "booking_cancel_settlement_whole" CHECK (
    ("cancel_keep_bp" IS NULL) = ("cancel_kept_minor" IS NULL)
    AND ("cancel_keep_bp" IS NULL) = ("cancel_refund_minor" IS NULL)
    AND ("cancel_keep_bp" IS NULL) = ("cancel_unpaid_minor" IS NULL)
    AND ("cancel_keep_bp" IS NULL OR "status" = 'CANCELLED')
    AND ("cancel_keep_bp" IS NULL OR ("cancel_keep_bp" BETWEEN 0 AND 10000
      AND "cancel_kept_minor" >= 0 AND "cancel_refund_minor" >= 0 AND "cancel_unpaid_minor" >= 0))
  );

-- A booking now has up to two quotes standing (decision 708): the one the family agreed, and an
-- open one for a change (a new date or plate count) waiting for them. Accepting the open one
-- replaces the agreed one, so an agreed quote can now be replaced too.
-- safe to deploy: the old index was stricter than the two that replace it, so every row fits both.
DROP INDEX "booking_quote_one_current_idx";
ALTER TABLE "booking_quote" DROP CONSTRAINT "booking_quote_accepted_or_replaced";

CREATE UNIQUE INDEX "booking_quote_one_open_idx" ON "booking_quote" ("booking_id")
  WHERE "replaced_at" IS NULL AND "accepted_at" IS NULL;
CREATE UNIQUE INDEX "booking_quote_one_agreed_idx" ON "booking_quote" ("booking_id")
  WHERE "replaced_at" IS NULL AND "accepted_at" IS NOT NULL;

-- What the dropped CHECK still owed: a quote is replaced only after it was accepted, never before.
ALTER TABLE "booking_quote"
  ADD CONSTRAINT "booking_quote_replaced_after_accepted" CHECK (
    "replaced_at" IS NULL OR "accepted_at" IS NULL OR "replaced_at" >= "accepted_at"
  );
