-- K1.3's mirror, corrected from its review (decision 1113): the occasion follows its booking's
-- number the way the family page always has. A number the venue moves the booking onto that is
-- already on the function as a co-host becomes its host, the co-host's row stepping down, so the
-- venue's edit no longer fails on the one-live-row-a-number index; and a number the venue clears
-- takes the host's row with it, as the family page cut that number off.

CREATE OR REPLACE FUNCTION mela_booking_follows() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT mela_booking_is_familys(NEW."status", NEW."family_phone")
     AND NOT EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = NEW."id") THEN
    RETURN NULL;
  END IF;

  PERFORM mela_ensure_booking_occasion(NEW."id");

  UPDATE "occasion" SET
    "kind" = mela_occasion_kind(NEW."occasion"),
    "title" = NEW."family_name",
    "date" = NEW."date",
    "guest_estimate" = CASE WHEN NEW."guests" >= 1 THEN NEW."guests" END,
    "status" = CASE NEW."status" WHEN 'COMPLETED' THEN 'DONE' WHEN 'CANCELLED' THEN 'CANCELLED' ELSE 'PLANNING' END::"occasion_status",
    "cancelled_at" = CASE WHEN NEW."status" = 'CANCELLED' THEN coalesce("cancelled_at", NEW."cancelled_at", now()) END,
    "updated_at" = now()
  WHERE "id" = NEW."id";

  IF NEW."family_phone" IS NULL THEN
    UPDATE "occasion_member" SET "removed_at" = now(), "updated_at" = now()
    WHERE "occasion_id" = NEW."id" AND "role" = 'HOST' AND "removed_at" IS NULL;
  ELSE
    UPDATE "occasion_member" SET "removed_at" = now(), "updated_at" = now()
    WHERE "occasion_id" = NEW."id" AND "role" = 'COHOST' AND "removed_at" IS NULL
      AND "phone" = NEW."family_phone";

    UPDATE "occasion_member" SET "phone" = NEW."family_phone", "updated_at" = now()
    WHERE "occasion_id" = NEW."id" AND "role" = 'HOST' AND "removed_at" IS NULL
      AND "phone" <> NEW."family_phone";

    -- A booking whose number came back after being cleared has its host again.
    INSERT INTO "occasion_member" ("id", "occasion_id", "role", "phone", "permissions", "created_at", "updated_at")
    SELECT gen_random_uuid(), NEW."id", 'HOST', NEW."family_phone", '{}', now(), now()
    WHERE NOT EXISTS (
      SELECT 1 FROM "occasion_member" m
      WHERE m."occasion_id" = NEW."id" AND m."role" = 'HOST' AND m."removed_at" IS NULL
    );
  END IF;

  UPDATE "booking" SET "occasion_id" = NEW."id" WHERE "id" = NEW."id" AND "occasion_id" IS NULL;

  RETURN NULL;
END
$$;
