-- K1.4's passes at home (decision 1121): a function no palace booking stands behind keeps a guest
-- list and an event its passes are issued on, in Mela's own functions organisation. Expand only:
-- the release before this still writes both booking keys and finds a function's event by its
-- booking, which a unique index keeps finding.

-- Mela's functions organisation (ADR 0013): where a function at home issues its passes and runs
-- its door. Nobody is its member, and the console's lists leave it out.
INSERT INTO "organization" ("id", "name", "slug", "currency", "country", "time_zone", "created_at")
VALUES ('00000000-0000-7000-8000-00000000f001', 'Mela functions', 'mela-functions', 'NPR', 'NP',
  'Asia/Kathmandu', now())
ON CONFLICT DO NOTHING;

-- A household of a function at home has no booking.
ALTER TABLE "household" ALTER COLUMN "booking_id" DROP NOT NULL;

-- A function's event is a row of its own, found by its function, and a palace's by its booking.
ALTER TABLE "function_event" DROP CONSTRAINT "function_event_pkey";
ALTER TABLE "function_event" ADD COLUMN "id" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "function_event" ADD CONSTRAINT "function_event_pkey" PRIMARY KEY ("id");
ALTER TABLE "function_event" ALTER COLUMN "booking_id" DROP NOT NULL;
CREATE UNIQUE INDEX "function_event_booking_id_key" ON "function_event"("booking_id");
DROP INDEX "function_event_occasion_id_idx";
CREATE UNIQUE INDEX "function_event_occasion_id_key" ON "function_event"("occasion_id");
