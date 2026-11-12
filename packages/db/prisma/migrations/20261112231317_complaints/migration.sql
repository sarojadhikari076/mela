-- Buyers' complaints to Mela and its replies (decision 501).
-- CreateEnum
CREATE TYPE "complaint_status" AS ENUM ('OPEN', 'ANSWERED', 'RESOLVED');

-- CreateTable
CREATE TABLE "complaint" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "order_code" TEXT,
    "organization_id" UUID,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "status" "complaint_status" NOT NULL DEFAULT 'OPEN',
    "assignee_id" UUID,
    "assignee_name" TEXT,
    "due_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ,

    CONSTRAINT "complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_reply" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "author_name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_reply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "complaint_reference_key" ON "complaint"("reference");

-- CreateIndex
CREATE INDEX "complaint_status_due_at_idx" ON "complaint"("status", "due_at");

-- CreateIndex
CREATE INDEX "complaint_reply_complaint_id_created_at_idx" ON "complaint_reply"("complaint_id", "created_at");

-- AddForeignKey
ALTER TABLE "complaint_reply" ADD CONSTRAINT "complaint_reply_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Decision 501: a complaint is in English or Nepali, has one of the categories the page offers, and
-- is due fifteen days after it arrived; resolved means a time it was resolved.
ALTER TABLE "complaint"
  ADD CONSTRAINT "complaint_language_known" CHECK ("language" IN ('en', 'ne')),
  ADD CONSTRAINT "complaint_category_known" CHECK (
    "category" IN ('TICKETS', 'REFUND', 'EVENT', 'PAYMENT', 'PRIVACY', 'OTHER')
  ),
  ADD CONSTRAINT "complaint_due_in_time" CHECK ("due_at" = "created_at" + interval '15 days'),
  ADD CONSTRAINT "complaint_resolved_when" CHECK (("status" = 'RESOLVED') = ("resolved_at" IS NOT NULL)),
  ADD CONSTRAINT "complaint_reference_format" CHECK ("reference" ~ '^CMP-[A-Z2-9]{6}$');
