-- A payout request's key, made by the device for each body it sends (decision 1057): the same key
-- is the same request, so a double tap or a retry after a lost answer asks for one payout. Null on
-- payouts asked for before keys; a unique index treats nulls as all different.
ALTER TABLE "payout" ADD COLUMN "client_key" UUID;

CREATE UNIQUE INDEX "payout_organization_id_client_key_key" ON "payout"("organization_id", "client_key");
