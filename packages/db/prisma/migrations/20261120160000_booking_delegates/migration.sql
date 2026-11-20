-- The people a family's host trusts with their booking's page (doc 22, P2a; decisions 921 to 924).
-- Owned by the hosts module. The venue never reads it (rule 4); its key to the booking carries
-- organization_id, so a delegate can't name another venue's booking.

-- CreateEnum
CREATE TYPE "delegate_permission" AS ENUM ('MONEY');

-- CreateTable
CREATE TABLE "booking_delegate" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "permissions" "delegate_permission"[] NOT NULL DEFAULT ARRAY[]::"delegate_permission"[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "removed_at" TIMESTAMPTZ,

    CONSTRAINT "booking_delegate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "booking_delegate_booking_id_idx" ON "booking_delegate"("booking_id");

-- CreateIndex
CREATE INDEX "booking_delegate_organization_id_idx" ON "booking_delegate"("organization_id");

-- AddForeignKey
ALTER TABLE "booking_delegate" ADD CONSTRAINT "booking_delegate_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: what Prisma can't say.

-- One live row a number on a booking: adding someone again after removing them is a new row, and
-- the old one stays as the family's history (decision 924).
CREATE UNIQUE INDEX "booking_delegate_one_live_idx"
  ON "booking_delegate" ("booking_id", "phone")
  WHERE "removed_at" IS NULL;

-- A number proving itself finds its bookings across venues, so the family's code and its every
-- request (decision 923) lead with the number.
CREATE INDEX "booking_delegate_live_phone_idx"
  ON "booking_delegate" ("phone")
  WHERE "removed_at" IS NULL;

ALTER TABLE "booking_delegate"
  ADD CONSTRAINT "booking_delegate_phone_e164" CHECK ("phone" ~ '^\+[1-9][0-9]{6,14}$'),
  ADD CONSTRAINT "booking_delegate_name_length" CHECK (char_length(btrim("name")) BETWEEN 1 AND 80),
  ADD CONSTRAINT "booking_delegate_removed_after_added" CHECK ("removed_at" IS NULL OR "removed_at" >= "created_at");

-- The host is the booking's own number, found by it, so the family's page leads with it too.
CREATE INDEX "booking_family_phone_idx"
  ON "booking" ("family_phone")
  WHERE "family_phone" IS NOT NULL;
