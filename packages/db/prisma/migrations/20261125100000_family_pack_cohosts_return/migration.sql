-- K1.3's second step (decision 1118): the family pack opens by its function's live members, so the
-- mirror's co-hosts must be the family page's delegates whatever the venue does to the booking's
-- number. A delegate the number was moved onto stepped down as a co-host to host it (1113); when
-- the venue moves the number off them again, their co-host row comes back, as the family page
-- always let them in. Only rows that exist come back, so a number erased stays gone.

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

    -- A delegate the number has moved off is a co-host again.
    UPDATE "occasion_member" m SET "removed_at" = NULL, "updated_at" = now()
    FROM "booking_delegate" d
    WHERE m."id" = d."id" AND m."occasion_id" = NEW."id" AND m."role" = 'COHOST'
      AND m."removed_at" IS NOT NULL
      AND d."booking_id" = NEW."id" AND d."removed_at" IS NULL
      AND d."phone" <> NEW."family_phone";
  END IF;

  UPDATE "booking" SET "occasion_id" = NEW."id" WHERE "id" = NEW."id" AND "occasion_id" IS NULL;

  RETURN NULL;
END
$$;
