-- CreateEnum
CREATE TYPE "option_group_type" AS ENUM ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TEXT');

-- CreateEnum
CREATE TYPE "option_group_scope" AS ENUM ('PER_ITEM', 'PER_ORDER');

-- CreateTable
CREATE TABLE "option_group" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "option_group_type" NOT NULL,
    "scope" "option_group_scope" NOT NULL,
    "is_required" BOOLEAN NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "option_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "option_choice" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "price_change_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "pool_id" UUID,

    CONSTRAINT "option_choice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_type_option_group" (
    "ticket_type_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,

    CONSTRAINT "ticket_type_option_group_pkey" PRIMARY KEY ("ticket_type_id","group_id")
);

-- CreateIndex
CREATE INDEX "option_group_event_id_idx" ON "option_group"("event_id");

-- CreateIndex
CREATE INDEX "option_group_organization_id_idx" ON "option_group"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "option_group_id_event_id_organization_id_key" ON "option_group"("id", "event_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "option_choice_pool_id_key" ON "option_choice"("pool_id");

-- CreateIndex
CREATE INDEX "option_choice_group_id_position_idx" ON "option_choice"("group_id", "position");

-- CreateIndex
CREATE INDEX "option_choice_event_id_idx" ON "option_choice"("event_id");

-- CreateIndex
CREATE INDEX "option_choice_organization_id_idx" ON "option_choice"("organization_id");

-- CreateIndex
CREATE INDEX "ticket_type_option_group_group_id_idx" ON "ticket_type_option_group"("group_id");

-- CreateIndex
CREATE INDEX "ticket_type_option_group_organization_id_idx" ON "ticket_type_option_group"("organization_id");

-- AddForeignKey
ALTER TABLE "option_group" ADD CONSTRAINT "option_group_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "option_choice" ADD CONSTRAINT "option_choice_group_id_event_id_organization_id_fkey" FOREIGN KEY ("group_id", "event_id", "organization_id") REFERENCES "option_group"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "option_choice" ADD CONSTRAINT "option_choice_pool_id_event_id_organization_id_fkey" FOREIGN KEY ("pool_id", "event_id", "organization_id") REFERENCES "inventory_pool"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ticket_type_option_group" ADD CONSTRAINT "ticket_type_option_group_ticket_type_id_event_id_organizat_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type_option_group" ADD CONSTRAINT "ticket_type_option_group_group_id_event_id_organization_id_fkey" FOREIGN KEY ("group_id", "event_id", "organization_id") REFERENCES "option_group"("id", "event_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints Prisma can't express. The API's schemas give friendlier errors first.
ALTER TABLE "option_choice"
  ADD CONSTRAINT "option_choice_position_not_negative" CHECK ("position" >= 0),
  ADD CONSTRAINT "option_choice_price_change" CHECK ("price_change_minor" = 0 OR "price_change_minor" >= 50);
