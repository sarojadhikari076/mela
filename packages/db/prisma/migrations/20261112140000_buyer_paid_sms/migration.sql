-- The buyer pays for SMS, not the organiser (doc 14, decision 453), and every event offers it, so
-- the organiser's channels and the charge on each message go. Nothing here was ever deployed.

-- What the buyer paid for SMS delivery. It is part of Mela's fee, never more than it.
ALTER TABLE "order" ADD COLUMN "message_fee_minor" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "order" ADD CONSTRAINT "order_message_fee_within_platform_fee"
  CHECK ("message_fee_minor" >= 0 AND "message_fee_minor" <= "platform_fee_minor");

ALTER TABLE "event" DROP CONSTRAINT "event_ticket_channels_known";
ALTER TABLE "event" DROP CONSTRAINT "event_ticket_channels_present";
ALTER TABLE "event" DROP CONSTRAINT "event_phone_channels_in_rupees";
ALTER TABLE "event" DROP COLUMN "ticket_channels";

ALTER TABLE "checkout" DROP CONSTRAINT "checkout_ticket_channels_present";
ALTER TABLE "checkout" DROP COLUMN "ticket_channels";

-- A message records what Mela sent and through which gateway; it charges nobody.
ALTER TABLE "message" DROP CONSTRAINT "message_event_id_currency_fkey";
ALTER TABLE "message" DROP CONSTRAINT "message_charge_sent";
ALTER TABLE "message" DROP COLUMN "charge_minor";
ALTER TABLE "message" DROP COLUMN "currency";
ALTER TABLE "message" ADD CONSTRAINT "message_provider_known"
  CHECK ("provider" IN ('SPARROW', 'TWILIO', 'MAILPIT'));
