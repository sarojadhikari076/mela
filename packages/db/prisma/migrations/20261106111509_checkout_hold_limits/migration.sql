-- Doc 07 asks for a limit on how much capacity one buyer, device or address can hold at once, and
-- says it must exist before release. A checkout now records the device that started it and the
-- address it came from, and `CheckoutsService` counts both before placing a hold.
--
-- `device_key` is added nullable, filled, then made NOT NULL, because the column is required and
-- rows already exist. Existing checkouts get a key of their own, so none of them counts against a
-- real device. `gen_random_uuid()` rather than `uuidv7()`: migrations must run on PostgreSQL 17
-- (see scripts/check-migrations.sh).

ALTER TABLE "checkout" ADD COLUMN "client_address" TEXT NOT NULL DEFAULT '';
ALTER TABLE "checkout" ADD COLUMN "device_key" UUID;

UPDATE "checkout" SET "device_key" = gen_random_uuid() WHERE "device_key" IS NULL;

ALTER TABLE "checkout" ALTER COLUMN "device_key" SET NOT NULL;

-- CreateIndex
CREATE INDEX "checkout_device_key_status_expires_at_idx" ON "checkout"("device_key", "status", "expires_at");

-- CreateIndex
CREATE INDEX "checkout_client_address_status_expires_at_idx" ON "checkout"("client_address", "status", "expires_at");
