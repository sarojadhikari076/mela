-- An order's items carry its organisation and event, so their keys can name both (decision 1061):
-- an item belongs to its own order and to a ticket type of that order's event and organisation,
-- and nothing in the database let one name a deleted or another organisation's ticket type. A
-- palace family's function names its one ticket type the same way.
--
-- safe to deploy: the trigger below fills the new columns for the old release's inserts, and the
-- dropped key is replaced in the same transaction by one that holds everything it held.

ALTER TABLE "order_item" ADD COLUMN "organization_id" UUID, ADD COLUMN "event_id" UUID;

UPDATE "order_item" AS item
SET "organization_id" = "order"."organization_id", "event_id" = "order"."event_id"
FROM "order"
WHERE "order"."id" = item."order_id";

-- A writer that leaves them out, such as the release this one deploys over, gets its order's.
CREATE FUNCTION order_item_takes_its_order_keys() RETURNS trigger AS $$
BEGIN
  IF NEW."organization_id" IS NULL OR NEW."event_id" IS NULL THEN
    SELECT "organization_id", "event_id" INTO NEW."organization_id", NEW."event_id"
    FROM "order" WHERE "id" = NEW."order_id";
  END IF;

  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_item_takes_its_order_keys
BEFORE INSERT ON "order_item"
FOR EACH ROW EXECUTE FUNCTION order_item_takes_its_order_keys();

ALTER TABLE "order_item"
  ALTER COLUMN "organization_id" SET NOT NULL,
  ALTER COLUMN "event_id" SET NOT NULL;

CREATE UNIQUE INDEX "order_id_event_id_organization_id_key" ON "order"("id", "event_id", "organization_id");
CREATE INDEX "order_item_ticket_type_id_event_id_organization_id_idx" ON "order_item"("ticket_type_id", "event_id", "organization_id");

ALTER TABLE "order_item" DROP CONSTRAINT "order_item_order_id_fkey";
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_event_id_organization_id_fkey" FOREIGN KEY ("order_id", "event_id", "organization_id") REFERENCES "order"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- The ticket-type keys hold every row written from now on, and aren't checked against rows already
-- there (`NOT VALID`): the demo seed wrote six orders for a ticket type that never existed, which
-- these keys would have refused. A later migration validates them once production is emptied.
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_ticket_type_id_event_id_organization_id_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "function_event" ADD CONSTRAINT "function_event_ticket_type_id_event_id_organization_id_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
