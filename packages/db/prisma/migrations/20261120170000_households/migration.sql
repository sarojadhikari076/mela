-- A family's guests (doc 22, P2b; decisions 926 to 929): households and their answers, owned by
-- the hosts module; GUESTS for the delegates who invite them; and INVITE for the text that sends a
-- household its link on the venue's plan. The venue reads only the sums (rule 4).

-- AlterEnum
ALTER TYPE "delegate_permission" ADD VALUE 'GUESTS';

-- CreateTable
CREATE TABLE "household" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "invited" INTEGER NOT NULL,
    "phone" TEXT,
    "rsvp_count" INTEGER,
    "rsvp_at" TIMESTAMPTZ,
    "texted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "removed_at" TIMESTAMPTZ,

    CONSTRAINT "household_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "household_booking_id_idx" ON "household"("booking_id");

-- CreateIndex
CREATE INDEX "household_organization_id_idx" ON "household"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "household_id_organization_id_key" ON "household"("id", "organization_id");

-- AddForeignKey
ALTER TABLE "household" ADD CONSTRAINT "household_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: what Prisma can't say.

ALTER TABLE "household"
  ADD CONSTRAINT "household_name_length" CHECK (char_length(btrim("name")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "household_invited_range" CHECK ("invited" BETWEEN 1 AND 30),
  ADD CONSTRAINT "household_phone_e164" CHECK ("phone" IS NULL OR "phone" ~ '^\+[1-9][0-9]{6,14}$'),
  -- An answer is a count from none up to those invited, with when it was given, or no answer.
  ADD CONSTRAINT "household_rsvp_whole" CHECK (("rsvp_count" IS NULL) = ("rsvp_at" IS NULL)),
  ADD CONSTRAINT "household_rsvp_range" CHECK ("rsvp_count" IS NULL OR "rsvp_count" BETWEEN 0 AND "invited"),
  ADD CONSTRAINT "household_removed_after_added" CHECK ("removed_at" IS NULL OR "removed_at" >= "created_at");

-- A booking's live households, which every count and list reads.
CREATE INDEX "household_live_idx" ON "household" ("booking_id") WHERE "removed_at" IS NULL;

-- A household's invitation by SMS is one more of a booking's texts (decision 721), once a number.
-- safe to deploy: the purposes only grow, so every row the running release writes still fits.
ALTER TABLE "message" DROP CONSTRAINT "message_purpose_known";
ALTER TABLE "message" ADD CONSTRAINT "message_purpose_known" CHECK ("purpose" IN
  ('CODE', 'TICKETS', 'RESEND', 'RECEIPT', 'REMINDER', 'WAITLIST', 'QUOTE', 'QUOTE_CODE', 'INVITE'));
ALTER TABLE "message" DROP CONSTRAINT "message_belongs";
ALTER TABLE "message" ADD CONSTRAINT "message_belongs" CHECK (
  ("purpose" = 'CODE' AND "event_id" IS NOT NULL AND "checkout_id" IS NOT NULL)
  OR ("purpose" IN ('TICKETS', 'RESEND') AND "event_id" IS NOT NULL AND "order_id" IS NOT NULL)
  OR ("purpose" IN ('RECEIPT', 'REMINDER', 'WAITLIST', 'QUOTE', 'QUOTE_CODE', 'INVITE')
    AND "booking_id" IS NOT NULL
    AND "send_key" IS NOT NULL AND "order_id" IS NULL AND "checkout_id" IS NULL)
);
