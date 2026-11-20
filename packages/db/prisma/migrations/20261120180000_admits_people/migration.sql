-- The admission rule, generalised (doc 22, P2c; decision 930): a ticket admits up to `admits`
-- people, once an occurrence, and a scan records how many it let in. Every ticket is 1, as before;
-- a household's pass is N. `one_admission_per_ticket` is unchanged, so "once" is still the
-- database's to decide, and the trigger below holds "up to N".

-- safe to deploy: both columns default to 1, which is what every row means today, so the running
-- release's inserts still succeed and read the same.
ALTER TABLE "ticket" ADD COLUMN "admits" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "scan" ADD COLUMN "people" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "ticket" ADD CONSTRAINT "ticket_admits_range" CHECK ("admits" BETWEEN 1 AND 30);
ALTER TABLE "scan" ADD CONSTRAINT "scan_people_positive" CHECK ("people" >= 1);

-- A scan never lets in more than its ticket admits, whoever writes it: the door's count, a late
-- arrival added online, or a sync of a scan made with no signal.
CREATE FUNCTION scan_people_within_admits() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."people" > (SELECT "admits" FROM "ticket" WHERE "id" = NEW."ticket_id") THEN
    RAISE EXCEPTION 'A scan lets in more people than its ticket admits'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'scan_people_within_admits';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "scan_people_within_admits"
  BEFORE INSERT OR UPDATE OF "people", "ticket_id" ON "scan"
  FOR EACH ROW EXECUTE FUNCTION scan_people_within_admits();

-- And a ticket's admits never falls below what a live admission on it already let in.
CREATE FUNCTION ticket_admits_cover_admissions() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."admits" < (
    SELECT COALESCE(MAX("people"), 1) FROM "scan"
    WHERE "ticket_id" = NEW."id" AND "result" = 'ADMITTED' AND "voided_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'A ticket admits fewer people than one of its admissions let in'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'ticket_admits_cover_admissions';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "ticket_admits_cover_admissions"
  BEFORE UPDATE OF "admits" ON "ticket"
  FOR EACH ROW EXECUTE FUNCTION ticket_admits_cover_admissions();
