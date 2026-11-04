-- CreateEnum
CREATE TYPE "event_discovery" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "platform_role" AS ENUM ('ADMIN', 'SUPPORT');

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "discovery" "event_discovery" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "takedown_reason" TEXT,
ADD COLUMN     "taken_down_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "suspended_at" TIMESTAMPTZ,
ADD COLUMN     "suspended_reason" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "disabled_at" TIMESTAMPTZ,
ADD COLUMN     "disabled_reason" TEXT,
ADD COLUMN     "platform_role" "platform_role";

-- CreateTable
CREATE TABLE "platform_audit_entry" (
    "id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "actor_name" TEXT NOT NULL,
    "actor_email" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "target_label" TEXT NOT NULL,
    "reason" TEXT,
    "details" JSONB,
    "ip" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_audit_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_note" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "author_name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "platform_audit_entry_id_idx" ON "platform_audit_entry"("id" DESC);

-- CreateIndex
CREATE INDEX "platform_audit_entry_target_id_idx" ON "platform_audit_entry"("target_id");

-- CreateIndex
CREATE INDEX "platform_note_organization_id_id_idx" ON "platform_note"("organization_id", "id" DESC);

-- Events already on sale were listed before review existed, so they stay listed.
UPDATE "event" SET "discovery" = 'APPROVED' WHERE "status" IN ('PUBLISHED', 'CANCELLED');

-- History of what TicketPulse staff did can't be rewritten, even by them.
CREATE FUNCTION "platform_audit_is_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'platform_audit_entry is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "platform_audit_no_changes"
  BEFORE UPDATE OR DELETE ON "platform_audit_entry"
  FOR EACH ROW EXECUTE FUNCTION "platform_audit_is_append_only"();

CREATE TRIGGER "platform_audit_no_truncate"
  BEFORE TRUNCATE ON "platform_audit_entry"
  FOR EACH STATEMENT EXECUTE FUNCTION "platform_audit_is_append_only"();
