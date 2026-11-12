-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "organizer_kind" AS ENUM ('INDIVIDUAL', 'COMPANY');

-- CreateEnum
CREATE TYPE "verification_document_kind" AS ENUM ('IDENTITY', 'COMPANY_REGISTRATION', 'PAN_CERTIFICATE', 'BANK_PROOF');

-- CreateTable
CREATE TABLE "organizer_verification" (
    "organization_id" UUID NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'DRAFT',
    "kind" "organizer_kind" NOT NULL DEFAULT 'INDIVIDUAL',
    "legal_name" TEXT NOT NULL DEFAULT '',
    "pan_number" TEXT NOT NULL DEFAULT '',
    "registration_number" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "bank_name" TEXT NOT NULL DEFAULT '',
    "bank_branch" TEXT NOT NULL DEFAULT '',
    "account_name" TEXT NOT NULL DEFAULT '',
    "account_number_sealed" TEXT,
    "account_number_last4" TEXT NOT NULL DEFAULT '',
    "review_note" TEXT NOT NULL DEFAULT '',
    "submitted_at" TIMESTAMPTZ,
    "reviewed_at" TIMESTAMPTZ,
    "reviewed_by_id" UUID,
    "approved_at" TIMESTAMPTZ,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "organizer_verification_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "verification_document" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "kind" "verification_document_kind" NOT NULL,
    "file_name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "uploaded_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organizer_verification_status_submitted_at_idx" ON "organizer_verification"("status", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "verification_document_storage_key_key" ON "verification_document"("storage_key");

-- CreateIndex
CREATE INDEX "verification_document_organization_id_kind_idx" ON "verification_document"("organization_id", "kind");

-- AddForeignKey
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_document" ADD CONSTRAINT "verification_document_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizer_verification"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Decision 464. A PAN is nine digits, a company names its registration, and a sealed account
-- number always has its last four beside it.
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_pan_digits"
  CHECK ("pan_number" = '' OR "pan_number" ~ '^[0-9]{9}$');
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_account_named"
  CHECK (("account_number_sealed" IS NULL) = ("account_number_last4" = ''));
-- Nothing reaches a reviewer half filled in: a check waiting or approved has a name, a PAN and
-- an account. One sent back for changes may be part way through being put right.
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_complete"
  CHECK ("status" NOT IN ('SUBMITTED', 'APPROVED') OR (
    "legal_name" <> '' AND "pan_number" <> '' AND "account_number_sealed" IS NOT NULL
    AND "submitted_at" IS NOT NULL
    AND ("kind" = 'INDIVIDUAL' OR "registration_number" <> '')
  ));
-- A decision says who made it, and a refusal or a request for changes says why.
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_reviewed"
  CHECK ("status" NOT IN ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED')
    OR ("reviewed_at" IS NOT NULL AND "reviewed_by_id" IS NOT NULL));
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_explained"
  CHECK ("status" NOT IN ('CHANGES_REQUESTED', 'REJECTED') OR length(btrim("review_note")) > 0);
ALTER TABLE "verification_document" ADD CONSTRAINT "verification_document_type"
  CHECK ("content_type" IN ('image/jpeg', 'image/png', 'application/pdf'));
ALTER TABLE "verification_document" ADD CONSTRAINT "verification_document_size"
  CHECK ("size_bytes" > 0 AND "size_bytes" <= 10485760);
