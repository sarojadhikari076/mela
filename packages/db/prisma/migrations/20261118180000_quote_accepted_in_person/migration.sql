-- A family can agree a quote in person, recorded by the venue's staff (decision 736). Owned by bookings.

-- AlterTable
ALTER TABLE "booking_quote" ADD COLUMN "accepted_in_person" BOOLEAN NOT NULL DEFAULT false;
