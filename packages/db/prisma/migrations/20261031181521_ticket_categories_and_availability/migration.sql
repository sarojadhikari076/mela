-- CreateEnum
CREATE TYPE "ticket_item_type" AS ENUM ('ADMISSION', 'MERCHANDISE', 'PARKING', 'CAMPING', 'FOOD_AND_DRINK', 'UPGRADE', 'OTHER');

-- CreateEnum
CREATE TYPE "ticket_sale_mode" AS ENUM ('STANDALONE', 'ADD_ON');

-- CreateEnum
CREATE TYPE "ticket_status" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ticket_visibility" AS ENUM ('PUBLIC', 'HIDDEN_WHEN_UNAVAILABLE', 'UNLISTED', 'STAFF_ONLY');

-- AlterTable
ALTER TABLE "inventory_pool" ADD COLUMN     "is_dedicated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ticket_type" ADD COLUMN     "category_id" UUID,
ADD COLUMN     "item_type" "ticket_item_type" NOT NULL DEFAULT 'ADMISSION',
ADD COLUMN     "max_per_order" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "max_per_parent" INTEGER,
ADD COLUMN     "min_per_order" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "minimum_age" INTEGER,
ADD COLUMN     "position" INTEGER,
ADD COLUMN     "release_after_id" UUID,
ADD COLUMN     "sale_mode" "ticket_sale_mode" NOT NULL DEFAULT 'STANDALONE',
ADD COLUMN     "sales_ends_at" TIMESTAMPTZ,
ADD COLUMN     "sales_starts_at" TIMESTAMPTZ,
ADD COLUMN     "status" "ticket_status" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "valid_from" TIMESTAMPTZ,
ADD COLUMN     "valid_until" TIMESTAMPTZ,
ADD COLUMN     "visibility" "ticket_visibility" NOT NULL DEFAULT 'PUBLIC';

-- CreateTable
CREATE TABLE "ticket_category" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ticket_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_add_on" (
    "add_on_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "ticket_add_on_pkey" PRIMARY KEY ("add_on_id","parent_id")
);

-- Every existing ticket moves into one category per event, keeping its current order.
INSERT INTO "ticket_category" ("id", "organization_id", "event_id", "name", "description", "position", "updated_at")
SELECT gen_random_uuid(), "organization_id", "event_id", 'Tickets', '', 0, CURRENT_TIMESTAMP
FROM "ticket_type"
GROUP BY "organization_id", "event_id";

UPDATE "ticket_type" AS t
SET "category_id" = c."id",
    "position" = ranked."position"
FROM "ticket_category" AS c,
     (SELECT "id", (ROW_NUMBER() OVER (PARTITION BY "event_id" ORDER BY "id") - 1)::integer AS "position"
      FROM "ticket_type") AS ranked
WHERE c."event_id" = t."event_id" AND ranked."id" = t."id";

ALTER TABLE "ticket_type"
  ALTER COLUMN "category_id" SET NOT NULL,
  ALTER COLUMN "position" SET NOT NULL;

-- CreateIndex
CREATE INDEX "ticket_category_event_id_position_idx" ON "ticket_category"("event_id", "position");

-- CreateIndex
CREATE INDEX "ticket_category_organization_id_idx" ON "ticket_category"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_category_id_event_id_organization_id_key" ON "ticket_category"("id", "event_id", "organization_id");

-- CreateIndex
CREATE INDEX "ticket_add_on_parent_id_idx" ON "ticket_add_on"("parent_id");

-- CreateIndex
CREATE INDEX "ticket_add_on_organization_id_idx" ON "ticket_add_on"("organization_id");

-- CreateIndex
CREATE INDEX "ticket_type_category_id_position_idx" ON "ticket_type"("category_id", "position");

-- AddForeignKey
ALTER TABLE "ticket_category" ADD CONSTRAINT "ticket_category_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_category_id_event_id_organization_id_fkey" FOREIGN KEY ("category_id", "event_id", "organization_id") REFERENCES "ticket_category"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_release_after_id_event_id_organization_id_fkey" FOREIGN KEY ("release_after_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ticket_add_on" ADD CONSTRAINT "ticket_add_on_add_on_id_event_id_organization_id_fkey" FOREIGN KEY ("add_on_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_add_on" ADD CONSTRAINT "ticket_add_on_parent_id_event_id_organization_id_fkey" FOREIGN KEY ("parent_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints Prisma can't express. The API's schemas give friendlier errors first.
ALTER TABLE "ticket_category"
  ADD CONSTRAINT "ticket_category_position_not_negative" CHECK ("position" >= 0);

ALTER TABLE "ticket_type"
  ADD CONSTRAINT "ticket_type_position_not_negative" CHECK ("position" >= 0),
  ADD CONSTRAINT "ticket_type_sales_window" CHECK ("sales_ends_at" > "sales_starts_at"),
  ADD CONSTRAINT "ticket_type_valid_window" CHECK ("valid_until" > "valid_from"),
  ADD CONSTRAINT "ticket_type_order_limits" CHECK ("min_per_order" >= 1 AND "max_per_order" >= "min_per_order"),
  ADD CONSTRAINT "ticket_type_parent_limit" CHECK ("max_per_parent" IS NULL OR ("max_per_parent" >= 1 AND "sale_mode" = 'ADD_ON')),
  ADD CONSTRAINT "ticket_type_minimum_age" CHECK ("minimum_age" BETWEEN 1 AND 120),
  ADD CONSTRAINT "ticket_type_not_released_after_itself" CHECK ("release_after_id" <> "id");

ALTER TABLE "ticket_add_on"
  ADD CONSTRAINT "ticket_add_on_not_its_own_parent" CHECK ("add_on_id" <> "parent_id");
