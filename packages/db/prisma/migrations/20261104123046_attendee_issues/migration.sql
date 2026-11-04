-- CreateEnum
CREATE TYPE "issue_kind" AS ENUM ('LOST_ITEM', 'FOUND_ITEM', 'SAFETY', 'ACCESSIBILITY', 'TICKETS_ENTRY', 'FACILITIES', 'OTHER');

-- CreateEnum
CREATE TYPE "issue_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "issue_priority" AS ENUM ('NORMAL', 'URGENT');

-- CreateEnum
CREATE TYPE "issue_source" AS ENUM ('BUYER', 'PUBLIC', 'STAFF');

-- CreateEnum
CREATE TYPE "issue_author_type" AS ENUM ('REPORTER', 'STAFF', 'SYSTEM');

-- CreateTable
CREATE TABLE "issue" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID,
    "reference" TEXT NOT NULL,
    "kind" "issue_kind" NOT NULL,
    "status" "issue_status" NOT NULL DEFAULT 'OPEN',
    "priority" "issue_priority" NOT NULL DEFAULT 'NORMAL',
    "source" "issue_source" NOT NULL,
    "summary" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "item" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "happened_when" TEXT NOT NULL DEFAULT '',
    "reporter_name" TEXT NOT NULL DEFAULT '',
    "reporter_email" TEXT NOT NULL DEFAULT '',
    "reporter_phone" TEXT NOT NULL DEFAULT '',
    "link_version" INTEGER NOT NULL DEFAULT 1,
    "assignee_id" UUID,
    "assignee_name" TEXT NOT NULL DEFAULT '',
    "related_issue_id" UUID,
    "needs_reply" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "last_activity_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "issue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issue_message" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "author_type" "issue_author_type" NOT NULL,
    "author_id" UUID,
    "author_name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "issue_reference_key" ON "issue"("reference");

-- CreateIndex
CREATE INDEX "issue_organization_id_status_last_activity_at_idx" ON "issue"("organization_id", "status", "last_activity_at" DESC);

-- CreateIndex
CREATE INDEX "issue_event_id_status_idx" ON "issue"("event_id", "status");

-- CreateIndex
CREATE INDEX "issue_order_id_idx" ON "issue"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "issue_id_organization_id_key" ON "issue"("id", "organization_id");

-- CreateIndex
CREATE INDEX "issue_message_issue_id_created_at_idx" ON "issue_message"("issue_id", "created_at");

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_related_issue_id_fkey" FOREIGN KEY ("related_issue_id") REFERENCES "issue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_message" ADD CONSTRAINT "issue_message_issue_id_organization_id_fkey" FOREIGN KEY ("issue_id", "organization_id") REFERENCES "issue"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Added by hand. Limits the API also checks, so nothing can store more (doc 06, "Issues").
ALTER TABLE "issue" ADD CONSTRAINT "issue_text_lengths"
  CHECK (
    char_length(summary) BETWEEN 1 AND 120
    AND char_length(details) <= 4000
    AND char_length(item) <= 200
    AND char_length(location) <= 200
    AND char_length(happened_when) <= 200
    AND char_length(reporter_name) <= 100
    AND char_length(reporter_email) <= 254
    AND char_length(reporter_phone) <= 40
  );
-- Only something the team logged has no reporter.
ALTER TABLE "issue" ADD CONSTRAINT "issue_reporter_unless_staff"
  CHECK (source = 'STAFF' OR (reporter_email <> '' AND reporter_name <> ''));
-- Only a buyer's report points at an order.
ALTER TABLE "issue" ADD CONSTRAINT "issue_order_only_from_buyer"
  CHECK ((source = 'BUYER') = (order_id IS NOT NULL));
ALTER TABLE "issue" ADD CONSTRAINT "issue_not_related_to_itself"
  CHECK (related_issue_id IS NULL OR related_issue_id <> id);
ALTER TABLE "issue" ADD CONSTRAINT "issue_resolved_at_matches"
  CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL));
ALTER TABLE "issue" ADD CONSTRAINT "issue_version_positive" CHECK (version >= 1 AND link_version >= 1);
ALTER TABLE "issue_message" ADD CONSTRAINT "issue_message_body_length"
  CHECK (char_length(body) BETWEEN 1 AND 4000);
-- The reporter never writes an internal note.
ALTER TABLE "issue_message" ADD CONSTRAINT "issue_message_reporter_is_public"
  CHECK (author_type <> 'REPORTER' OR NOT is_internal);
