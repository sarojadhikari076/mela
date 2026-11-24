-- A booking keeps the currency its money is in (decision 1079): every amount on it, its quote, its
-- schedule, its payments and their receipts, read in that currency rather than the venue's
-- currency of today, which the venue can change once nothing stands (decision 1066).

ALTER TABLE "booking" ADD COLUMN "currency" CHAR(3);

-- The currency each booking's money is already in: its payments', then the quote the family
-- accepted, then its latest quote, and the venue's for a booking with none of those.
UPDATE "booking" b SET "currency" = COALESCE(
  (SELECT p."currency" FROM "booking_payment" p
    WHERE p."booking_id" = b."id" ORDER BY p."recorded_at" DESC, p."id" DESC LIMIT 1),
  (SELECT q."currency" FROM "booking_quote" q
    WHERE q."booking_id" = b."id" AND q."accepted_at" IS NOT NULL
    ORDER BY q."accepted_at" DESC, q."id" DESC LIMIT 1),
  (SELECT q."currency" FROM "booking_quote" q
    WHERE q."booking_id" = b."id" ORDER BY q."created_at" DESC, q."id" DESC LIMIT 1),
  (SELECT o."currency" FROM "organization" o WHERE o."id" = b."organization_id"));

-- The release this deploys over logs bookings without a currency, so a writer that leaves it out
-- gets its venue's, as the new release sets it itself. Checked before NOT NULL is.
CREATE FUNCTION "booking_currency_from_venue"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."currency" IS NULL THEN
    SELECT o."currency" INTO NEW."currency" FROM "organization" o WHERE o."id" = NEW."organization_id";
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER "booking_currency_from_venue" BEFORE INSERT ON "booking"
  FOR EACH ROW EXECUTE FUNCTION "booking_currency_from_venue"();

-- safe to deploy: every booking was given one above, and the trigger gives one to every booking the
-- running release logs without it.
ALTER TABLE "booking" ALTER COLUMN "currency" SET NOT NULL;

-- A payment can only be in its booking's currency, and a booking with payments can't change it.
CREATE UNIQUE INDEX "booking_id_organization_id_currency_key" ON "booking"("id", "organization_id", "currency");

ALTER TABLE "booking_payment" DROP CONSTRAINT "booking_payment_booking_id_organization_id_fkey";

ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_booking_id_organization_id_currency_fkey"
  FOREIGN KEY ("booking_id", "organization_id", "currency")
  REFERENCES "booking"("id", "organization_id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;
