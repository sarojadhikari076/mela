-- Tickets by phone, Phase N's slice 8a (doc 14, decisions 447 and 448). An event says how its
-- tickets go, email and paid channels such as SMS; a checkout keeps that and the buyer's proved
-- number; an order copies them; and every paid message is a row with its charge.

-- How an event's tickets go. Email alone until the organiser turns a paid channel on, and a paid
-- channel only on a rupee event, where Mela collects and can deduct its charges from a payout.
-- Prisma declares a list column nullable, so its CHECK says NOT NULL instead.
ALTER TABLE "event" ADD COLUMN "ticket_channels" TEXT[] DEFAULT ARRAY['EMAIL']::TEXT[];
ALTER TABLE "event" ADD CONSTRAINT "event_ticket_channels_known"
  CHECK ("ticket_channels" <@ ARRAY['EMAIL', 'SMS']::TEXT[]);
ALTER TABLE "event" ADD CONSTRAINT "event_ticket_channels_present"
  CHECK ("ticket_channels" IS NOT NULL AND cardinality("ticket_channels") > 0);
ALTER TABLE "event" ADD CONSTRAINT "event_phone_channels_in_rupees"
  CHECK (NOT ("ticket_channels" && ARRAY['SMS']::TEXT[]) OR "currency" = 'NPR');

-- What the checkout was offered, the channel the buyer picked, and the code proving their number.
ALTER TABLE "checkout"
  ADD COLUMN "ticket_channels" TEXT[] DEFAULT ARRAY['EMAIL']::TEXT[],
  ADD COLUMN "phone_channel" TEXT,
  ADD COLUMN "phone_verified_at" TIMESTAMPTZ,
  ADD COLUMN "phone_code_hash" TEXT,
  ADD COLUMN "phone_code_expires_at" TIMESTAMPTZ,
  ADD COLUMN "phone_code_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "phone_codes_sent" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "phone_code_sent_at" TIMESTAMPTZ;
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_phone_channel_known"
  CHECK ("phone_channel" IS NULL OR "phone_channel" IN ('SMS'));
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_ticket_channels_present"
  CHECK ("ticket_channels" IS NOT NULL AND cardinality("ticket_channels") > 0);

ALTER TABLE "order"
  ADD COLUMN "phone_channel" TEXT,
  ADD COLUMN "phone_verified_at" TIMESTAMPTZ;
ALTER TABLE "order" ADD CONSTRAINT "order_phone_channel_known"
  CHECK ("phone_channel" IS NULL OR "phone_channel" IN ('SMS'));
-- A sale reaches its buyer by email or by a proved number. A guest can have neither, as before.
ALTER TABLE "order" ADD CONSTRAINT "order_contact_present"
  CHECK ("kind" = 'GUEST' OR "email" <> '' OR "phone_verified_at" IS NOT NULL);

CREATE TABLE "message" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID,
    "checkout_id" UUID,
    "channel" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "segments" INTEGER NOT NULL DEFAULT 0,
    "charge_minor" INTEGER NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_reference" TEXT,
    "failure" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMPTZ,

    CONSTRAINT "message_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "message_channel_known" CHECK ("channel" IN ('SMS')),
    CONSTRAINT "message_purpose_known" CHECK ("purpose" IN ('CODE', 'TICKETS', 'RESEND')),
    CONSTRAINT "message_status_known" CHECK ("status" IN ('PENDING', 'SENT', 'FAILED')),
    -- Only what the gateway accepted is charged, and never a negative amount.
    CONSTRAINT "message_charge_sent" CHECK ("charge_minor" >= 0 AND ("status" = 'SENT' OR "charge_minor" = 0)),
    -- A code belongs to a checkout and tickets to an order.
    CONSTRAINT "message_belongs" CHECK (
      ("purpose" = 'CODE' AND "checkout_id" IS NOT NULL) OR ("purpose" <> 'CODE' AND "order_id" IS NOT NULL)
    )
);

CREATE INDEX "message_event_id_status_idx" ON "message"("event_id", "status");
CREATE INDEX "message_organization_id_created_at_idx" ON "message"("organization_id", "created_at");
CREATE INDEX "message_order_id_idx" ON "message"("order_id");
-- An order's tickets go by SMS at most once by themselves; a resend is asked for and is a new row.
CREATE UNIQUE INDEX "message_order_tickets_once" ON "message"("order_id", "channel")
  WHERE "purpose" = 'TICKETS';

ALTER TABLE "message" ADD CONSTRAINT "message_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "message" ADD CONSTRAINT "message_order_id_organization_id_fkey" FOREIGN KEY ("order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "message" ADD CONSTRAINT "message_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
