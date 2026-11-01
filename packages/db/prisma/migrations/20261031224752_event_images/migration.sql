-- CreateEnum
CREATE TYPE "media_kind" AS ENUM ('EVENT_COVER', 'EVENT_LOGO', 'TICKET_IMAGE');

-- CreateEnum
CREATE TYPE "media_status" AS ENUM ('PENDING', 'READY');

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "cover_image_id" UUID,
ADD COLUMN     "logo_image_id" UUID;

-- AlterTable
ALTER TABLE "ticket_type" ADD COLUMN     "image_id" UUID;

-- CreateTable
CREATE TABLE "media" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "kind" "media_kind" NOT NULL,
    "status" "media_status" NOT NULL DEFAULT 'PENDING',
    "width" INTEGER,
    "height" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_event_id_idx" ON "media"("event_id");

-- CreateIndex
CREATE INDEX "media_organization_id_idx" ON "media"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "media_id_event_id_organization_id_key" ON "media"("id", "event_id", "organization_id");

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_image_id_event_id_organization_id_fkey" FOREIGN KEY ("image_id", "event_id", "organization_id") REFERENCES "media"("id", "event_id", "organization_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_cover_image_id_id_organization_id_fkey" FOREIGN KEY ("cover_image_id", "id", "organization_id") REFERENCES "media"("id", "event_id", "organization_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_logo_image_id_id_organization_id_fkey" FOREIGN KEY ("logo_image_id", "id", "organization_id") REFERENCES "media"("id", "event_id", "organization_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
