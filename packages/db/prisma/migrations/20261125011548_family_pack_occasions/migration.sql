-- K1.3, the expand half (ADR 0013, decisions 1105 and 1112): every palace booking with family data
-- gets an occasion with the booking's own id, so every gift's seal (bound to that id), shared link
-- and push in flight stays valid and nothing is re-sealed. Its host is the booking's number and its
-- co-hosts the booking's delegates, each with the delegate's own id. The family pack's rows carry
-- `occasion_id` beside `booking_id`. Nothing is dropped: the contract half (K1.8) does that once a
-- release has run on this and the owner has tested it.
--
-- The database keeps the mirror itself, so the release this deploys over, and the code that still
-- writes the old way, write valid rows: a booking held for a family makes its occasion and follows
-- its day, guests, state and number; a delegate added, changed or removed is the same co-host; a
-- household, function event, gift or abroad page is written with its occasion, a blessing with its
-- page's. `mela_backfill_family_occasions()` makes the mirror for what is already there, and a
-- test runs it again to prove it makes the same.

ALTER TABLE "booking" ADD COLUMN "occasion_id" UUID;
ALTER TABLE "household" ADD COLUMN "occasion_id" UUID;
ALTER TABLE "function_event" ADD COLUMN "occasion_id" UUID;
ALTER TABLE "gift" ADD COLUMN "occasion_id" UUID;
ALTER TABLE "abroad_page" ADD COLUMN "occasion_id" UUID;
ALTER TABLE "blessing" ADD COLUMN "occasion_id" UUID;

-- Set to null, not cascaded, while both keys stand: an occasion erased with its host's number leaves
-- the venue's booking and the rows the old keys still own as they were.
ALTER TABLE "booking" ADD CONSTRAINT "booking_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "household" ADD CONSTRAINT "household_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "function_event" ADD CONSTRAINT "function_event_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "gift" ADD CONSTRAINT "gift_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "abroad_page" ADD CONSTRAINT "abroad_page_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "blessing" ADD CONSTRAINT "blessing_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "booking_occasion_id_idx" ON "booking"("occasion_id");
CREATE INDEX "household_occasion_id_idx" ON "household"("occasion_id");
CREATE INDEX "function_event_occasion_id_idx" ON "function_event"("occasion_id");
CREATE INDEX "gift_occasion_id_idx" ON "gift"("occasion_id");
CREATE INDEX "abroad_page_occasion_id_idx" ON "abroad_page"("occasion_id");
CREATE INDEX "blessing_occasion_id_idx" ON "blessing"("occasion_id");

-- A booking's kind of function as an occasion's: a reception is a wedding's.
CREATE FUNCTION mela_occasion_kind(kind "booking_occasion") RETURNS "occasion_kind"
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE kind
    WHEN 'WEDDING' THEN 'WEDDING'
    WHEN 'RECEPTION' THEN 'WEDDING'
    WHEN 'BRATABANDHA' THEN 'BRATABANDHA'
    WHEN 'PASNI' THEN 'PASNI'
    WHEN 'BIRTHDAY' THEN 'BIRTHDAY'
    WHEN 'CORPORATE' THEN 'CORPORATE'
    ELSE 'OTHER'
  END::"occasion_kind"
$$;

-- The bookings a family reads (`FAMILY_STATUSES`): an enquiry is still the venue's lead.
CREATE FUNCTION mela_booking_is_familys(status "booking_status", phone TEXT) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
  SELECT phone IS NOT NULL AND status IN ('HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED')
$$;

-- The booking's occasion, made if it isn't there, with its host and the booking's delegates; the
-- booking's id, or null for a booking that isn't there. Safe to call again.
CREATE FUNCTION mela_ensure_booking_occasion(booking_id UUID) RETURNS UUID
LANGUAGE plpgsql AS $$
DECLARE
  b "booking"%ROWTYPE;
BEGIN
  SELECT * INTO b FROM "booking" WHERE "id" = booking_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO "occasion" ("id", "kind", "title", "status", "date", "setting", "guest_estimate", "cancelled_at", "created_at", "updated_at")
  VALUES (
    b."id",
    mela_occasion_kind(b."occasion"),
    b."family_name",
    CASE b."status" WHEN 'COMPLETED' THEN 'DONE' WHEN 'CANCELLED' THEN 'CANCELLED' ELSE 'PLANNING' END::"occasion_status",
    b."date",
    'VENUE',
    CASE WHEN b."guests" >= 1 THEN b."guests" END,
    CASE WHEN b."status" = 'CANCELLED' THEN coalesce(b."cancelled_at", now()) END,
    b."created_at",
    now()
  )
  ON CONFLICT ("id") DO NOTHING;

  IF b."family_phone" IS NOT NULL THEN
    INSERT INTO "occasion_member" ("id", "occasion_id", "role", "phone", "permissions", "created_at", "updated_at")
    SELECT gen_random_uuid(), b."id", 'HOST', b."family_phone", '{}', now(), now()
    WHERE NOT EXISTS (
      SELECT 1 FROM "occasion_member" m
      WHERE m."occasion_id" = b."id" AND m."role" = 'HOST' AND m."removed_at" IS NULL
    )
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO "occasion_member" ("id", "occasion_id", "role", "name", "phone", "permissions", "created_at", "updated_at", "removed_at")
  SELECT d."id", b."id", 'COHOST', d."name", d."phone", d."permissions"::TEXT[]::"occasion_permission"[], d."created_at", d."updated_at", d."removed_at"
  FROM "booking_delegate" d
  WHERE d."booking_id" = b."id"
  ON CONFLICT DO NOTHING;

  RETURN b."id";
END
$$;

-- What is already there, made into occasions, and the pack's rows pointed at them.
CREATE FUNCTION mela_backfill_family_occasions() RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM mela_ensure_booking_occasion(b."id")
  FROM "booking" b
  WHERE mela_booking_is_familys(b."status", b."family_phone")
     OR EXISTS (SELECT 1 FROM "booking_delegate" d WHERE d."booking_id" = b."id")
     OR EXISTS (SELECT 1 FROM "household" h WHERE h."booking_id" = b."id")
     OR EXISTS (SELECT 1 FROM "function_event" f WHERE f."booking_id" = b."id")
     OR EXISTS (SELECT 1 FROM "gift" g WHERE g."booking_id" = b."id")
     OR EXISTS (SELECT 1 FROM "abroad_page" a WHERE a."booking_id" = b."id");

  UPDATE "booking" SET "occasion_id" = "id"
  WHERE "occasion_id" IS NULL AND EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = "booking"."id");

  UPDATE "household" SET "occasion_id" = "booking_id"
  WHERE "occasion_id" IS NULL AND EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = "household"."booking_id");

  UPDATE "function_event" SET "occasion_id" = "booking_id"
  WHERE "occasion_id" IS NULL AND EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = "function_event"."booking_id");

  UPDATE "gift" SET "occasion_id" = "booking_id"
  WHERE "occasion_id" IS NULL AND EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = "gift"."booking_id");

  UPDATE "abroad_page" SET "occasion_id" = "booking_id"
  WHERE "occasion_id" IS NULL AND EXISTS (SELECT 1 FROM "occasion" o WHERE o."id" = "abroad_page"."booking_id");

  UPDATE "blessing" b SET "occasion_id" = a."occasion_id"
  FROM "abroad_page" a
  WHERE b."page_id" = a."id" AND b."occasion_id" IS NULL AND a."occasion_id" IS NOT NULL;
END
$$;

-- A booking held for a family makes its occasion, and the occasion follows the booking's day,
-- guests, name, kind and state, and its number while the venue corrects it (decision 923).
CREATE FUNCTION mela_booking_follows() RETURNS TRIGGER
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

  IF NEW."family_phone" IS NOT NULL THEN
    UPDATE "occasion_member" SET "phone" = NEW."family_phone", "updated_at" = now()
    WHERE "occasion_id" = NEW."id" AND "role" = 'HOST' AND "removed_at" IS NULL
      AND "phone" <> NEW."family_phone";
  END IF;

  UPDATE "booking" SET "occasion_id" = NEW."id" WHERE "id" = NEW."id" AND "occasion_id" IS NULL;

  RETURN NULL;
END
$$;

CREATE TRIGGER "booking_follows"
AFTER INSERT OR UPDATE OF "status", "family_phone", "family_name", "occasion", "date", "guests"
ON "booking" FOR EACH ROW EXECUTE FUNCTION mela_booking_follows();

-- A delegate added, changed or removed is the same co-host, by the delegate's own id.
CREATE FUNCTION mela_delegate_follows() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM mela_ensure_booking_occasion(NEW."booking_id");

  BEGIN
    INSERT INTO "occasion_member" ("id", "occasion_id", "role", "name", "phone", "permissions", "created_at", "updated_at", "removed_at")
    VALUES (NEW."id", NEW."booking_id", 'COHOST', NEW."name", NEW."phone", NEW."permissions"::TEXT[]::"occasion_permission"[], NEW."created_at", now(), NEW."removed_at")
    ON CONFLICT ("id") DO UPDATE SET
      "name" = EXCLUDED."name",
      "phone" = EXCLUDED."phone",
      "permissions" = EXCLUDED."permissions",
      "removed_at" = EXCLUDED."removed_at",
      "updated_at" = now();
  EXCEPTION WHEN unique_violation THEN
    -- The number is the function's host already: the booking's own rule keeps it off as a delegate.
    NULL;
  END;

  RETURN NULL;
END
$$;

CREATE TRIGGER "booking_delegate_follows"
AFTER INSERT OR UPDATE ON "booking_delegate"
FOR EACH ROW EXECUTE FUNCTION mela_delegate_follows();

-- The family pack's rows, written by code that names only the booking, get its occasion too.
CREATE FUNCTION mela_pack_row_occasion() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."occasion_id" IS NULL THEN
    NEW."occasion_id" := mela_ensure_booking_occasion(NEW."booking_id");
  END IF;

  RETURN NEW;
END
$$;

CREATE TRIGGER "household_occasion" BEFORE INSERT ON "household" FOR EACH ROW EXECUTE FUNCTION mela_pack_row_occasion();
CREATE TRIGGER "function_event_occasion" BEFORE INSERT ON "function_event" FOR EACH ROW EXECUTE FUNCTION mela_pack_row_occasion();
CREATE TRIGGER "gift_occasion" BEFORE INSERT ON "gift" FOR EACH ROW EXECUTE FUNCTION mela_pack_row_occasion();
CREATE TRIGGER "abroad_page_occasion" BEFORE INSERT ON "abroad_page" FOR EACH ROW EXECUTE FUNCTION mela_pack_row_occasion();

CREATE FUNCTION mela_blessing_occasion() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."occasion_id" IS NULL THEN
    SELECT "occasion_id" INTO NEW."occasion_id" FROM "abroad_page" WHERE "id" = NEW."page_id";
  END IF;

  RETURN NEW;
END
$$;

CREATE TRIGGER "blessing_occasion" BEFORE INSERT ON "blessing" FOR EACH ROW EXECUTE FUNCTION mela_blessing_occasion();

SELECT mela_backfill_family_occasions();
