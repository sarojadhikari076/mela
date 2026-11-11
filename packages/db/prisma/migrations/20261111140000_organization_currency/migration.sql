-- An organisation sells in a currency of its own (doc 14, decision 433): the one each new event is
-- created in, and the one its Stripe account opens to pay out in. Every event keeps its own
-- currency (decision 430), so a change here moves nothing that already exists.

ALTER TABLE "organization" ADD COLUMN "currency" CHAR(3);

-- What an organisation already sells in is what most of its events are in. One with none sells in
-- the default, as every new event did until now.
UPDATE "organization" o
SET "currency" = coalesce(
  (
    SELECT e."currency"
    FROM "event" e
    WHERE e."organization_id" = o."id"
    GROUP BY e."currency"
    ORDER BY count(*) DESC, e."currency"
    LIMIT 1
  ),
  'GBP'
);

ALTER TABLE "organization"
  ALTER COLUMN "currency" SET NOT NULL,
  ADD CONSTRAINT "organization_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$');
