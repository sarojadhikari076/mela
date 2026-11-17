-- Decision 721: a message belongs to an event, as every one has so far, or to a venue's booking:
-- the receipts and reminders a venue texts a family, counted on the venue's plan. The `booking`
-- table comes with P1f, and `booking_id`'s foreign key with it. Every row here is an event's, and
-- the release still running writes only those, so each constraint below holds for it.

-- AlterTable
ALTER TABLE "message" ADD COLUMN "booking_id" UUID,
ADD COLUMN "send_key" TEXT,
ALTER COLUMN "event_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "message_booking_id_idx" ON "message"("booking_id");

-- Exactly one of the two.
ALTER TABLE "message" ADD CONSTRAINT "message_one_subject"
  CHECK (num_nonnulls("event_id", "booking_id") = 1);

-- What each kind of message is about: a code to a checkout and tickets to an order, of an event;
-- a receipt or a reminder to a booking, which has neither, named by the key that sends it once.
ALTER TABLE "message" DROP CONSTRAINT "message_purpose_known";
ALTER TABLE "message" ADD CONSTRAINT "message_purpose_known"
  CHECK ("purpose" IN ('CODE', 'TICKETS', 'RESEND', 'RECEIPT', 'REMINDER'));

ALTER TABLE "message" DROP CONSTRAINT "message_belongs";
ALTER TABLE "message" ADD CONSTRAINT "message_belongs" CHECK (
  ("purpose" = 'CODE' AND "event_id" IS NOT NULL AND "checkout_id" IS NOT NULL)
  OR ("purpose" IN ('TICKETS', 'RESEND') AND "event_id" IS NOT NULL AND "order_id" IS NOT NULL)
  OR ("purpose" IN ('RECEIPT', 'REMINDER') AND "booking_id" IS NOT NULL AND "send_key" IS NOT NULL
    AND "order_id" IS NULL AND "checkout_id" IS NULL)
);

-- A booking's text goes once per key, as an order's tickets go once (`message_order_tickets_once`):
-- a job retried after the gateway answered finds the row and sends nothing.
CREATE UNIQUE INDEX "message_booking_once" ON "message"("booking_id", "send_key")
  WHERE "booking_id" IS NOT NULL;
