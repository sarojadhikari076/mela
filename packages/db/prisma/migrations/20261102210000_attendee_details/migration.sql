-- AlterTable
ALTER TABLE "checkout_item" ADD COLUMN "attendees" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "order_item" ADD COLUMN "attendees" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "ticket" ADD COLUMN "attendee_name" TEXT NOT NULL DEFAULT '',
ADD COLUMN "attendee_email" TEXT NOT NULL DEFAULT '',
ADD COLUMN "attendee_email_requested" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "attendee_email_sent_at" TIMESTAMPTZ;

-- CreateIndex
CREATE INDEX "ticket_attendee_name_idx" ON "ticket" USING GIN ("attendee_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "ticket_attendee_email_idx" ON "ticket" USING GIN ("attendee_email" gin_trgm_ops);
