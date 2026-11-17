-- A venue's enquiries and bookings, the halls they stand in, the waitlist and appointments (doc 22,
-- P1d; decisions 690 to 697). Owned by the bookings module. Every link carries organization_id, so
-- a booking can't name another venue's hall, shift or family.

-- CreateEnum
CREATE TYPE "booking_status" AS ENUM ('ENQUIRY', 'HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "booking_source" AS ENUM ('CALL', 'CHAT', 'WALK_IN', 'OTHER');

-- CreateEnum
CREATE TYPE "booking_occasion" AS ENUM ('WEDDING', 'RECEPTION', 'BRATABANDHA', 'PASNI', 'BIRTHDAY', 'CORPORATE', 'OTHER');

-- CreateEnum
CREATE TYPE "appointment_kind" AS ENUM ('VISIT', 'TASTING');

-- CreateTable
CREATE TABLE "booking" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "status" "booking_status" NOT NULL DEFAULT 'ENQUIRY',
    "source" "booking_source" NOT NULL,
    "occasion" "booking_occasion" NOT NULL,
    "family_name" TEXT NOT NULL,
    "family_phone" TEXT,
    "guests" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "hall_id" UUID,
    "shift_id" UUID,
    "date" DATE,
    "held_until" TIMESTAMPTZ,
    "lapsed_at" TIMESTAMPTZ,
    "confirmed_at" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,
    "cancel_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hall_block" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "during" tstzrange NOT NULL,
    "released_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hall_block_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_entry" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "shift_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "freed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_appointment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "kind" "appointment_kind" NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "done_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_appointment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "booking_organization_id_status_idx" ON "booking"("organization_id", "status");

-- CreateIndex
CREATE INDEX "booking_organization_id_date_idx" ON "booking"("organization_id", "date");

-- CreateIndex
CREATE INDEX "booking_held_until_idx" ON "booking"("held_until");

-- CreateIndex
CREATE UNIQUE INDEX "booking_id_organization_id_key" ON "booking"("id", "organization_id");

-- CreateIndex
CREATE INDEX "hall_block_booking_id_idx" ON "hall_block"("booking_id");

-- CreateIndex
CREATE INDEX "hall_block_organization_id_idx" ON "hall_block"("organization_id");

-- CreateIndex
CREATE INDEX "waitlist_entry_organization_id_date_idx" ON "waitlist_entry"("organization_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_entry_booking_id_hall_id_shift_id_date_key" ON "waitlist_entry"("booking_id", "hall_id", "shift_id", "date");

-- CreateIndex
CREATE INDEX "booking_appointment_booking_id_idx" ON "booking_appointment"("booking_id");

-- CreateIndex
CREATE INDEX "booking_appointment_organization_id_at_idx" ON "booking_appointment"("organization_id", "at");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_hall_fkey" FOREIGN KEY ("hall_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_shift_fkey" FOREIGN KEY ("shift_id", "organization_id") REFERENCES "shift"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_block" ADD CONSTRAINT "hall_block_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_block" ADD CONSTRAINT "hall_block_hall_id_organization_id_fkey" FOREIGN KEY ("hall_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entry" ADD CONSTRAINT "waitlist_entry_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entry" ADD CONSTRAINT "waitlist_entry_hall_id_organization_id_fkey" FOREIGN KEY ("hall_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entry" ADD CONSTRAINT "waitlist_entry_shift_id_organization_id_fkey" FOREIGN KEY ("shift_id", "organization_id") REFERENCES "shift"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_appointment" ADD CONSTRAINT "booking_appointment_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---- Hand-written: what Prisma can't say -----------------------------------------------------

-- A slot is optional for an enquiry and required once the hall is held; held_until is set exactly
-- while HELD. A cancelled booking may keep the slot it had, as history.
ALTER TABLE "booking"
  ADD CONSTRAINT "booking_family_name_present" CHECK (btrim("family_name") <> ''),
  ADD CONSTRAINT "booking_guests_valid" CHECK ("guests" BETWEEN 1 AND 5000),
  ADD CONSTRAINT "booking_slot_whole" CHECK (
    ("hall_id" IS NULL) = ("shift_id" IS NULL) AND ("hall_id" IS NULL) = ("date" IS NULL)
  ),
  ADD CONSTRAINT "booking_slot_when_held" CHECK (
    "status" IN ('ENQUIRY', 'CANCELLED') OR "hall_id" IS NOT NULL
  ),
  ADD CONSTRAINT "booking_held_until_when_held" CHECK (("status" = 'HELD') = ("held_until" IS NOT NULL)),
  ADD CONSTRAINT "booking_cancelled_when_cancelled" CHECK (
    ("status" = 'CANCELLED') = ("cancelled_at" IS NOT NULL)
  );

ALTER TABLE "hall_block"
  ADD CONSTRAINT "hall_block_during_bounded" CHECK (
    NOT isempty("during") AND lower_inc("during") AND NOT upper_inc("during")
    AND NOT lower_inf("during") AND NOT upper_inf("during")
  );

-- The promise the booking book rests on (decision 691): no two unreleased blocks stand in one
-- physical hall at overlapping times. A combined hall writes a block for each part, so it and its
-- parts refuse each other too. Written test first: test/bookings.test.ts failed without it.
-- btree_gist, for uuid equality in a gist index, came with 20261112165832_platform_policy.
ALTER TABLE "hall_block"
  ADD CONSTRAINT "hall_block_no_overlap" EXCLUDE USING gist (
    "hall_id" WITH =, "during" WITH &&
  ) WHERE ("released_at" IS NULL);
