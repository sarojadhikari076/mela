-- A booking's quotes, and the accepted one copied onto the booking (doc 22, P1e; decisions 699 to
-- 703). Owned by the bookings module.

-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "advance_minor" INTEGER,
ADD COLUMN     "phone_verified_at" TIMESTAMPTZ,
ADD COLUMN     "quote" JSONB,
ADD COLUMN     "quote_accepted_at" TIMESTAMPTZ,
ADD COLUMN     "terms" JSONB,
ADD COLUMN     "total_minor" INTEGER;

-- CreateTable
CREATE TABLE "booking_quote" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "input" JSONB NOT NULL,
    "priced" JSONB NOT NULL,
    "total_minor" INTEGER NOT NULL,
    "vat_minor" INTEGER NOT NULL,
    "vat_rate_bp" INTEGER NOT NULL,
    "advance_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "terms" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "texted_at" TIMESTAMPTZ,
    "replaced_at" TIMESTAMPTZ,
    "accepted_at" TIMESTAMPTZ,
    "code_hash" TEXT,
    "code_expires_at" TIMESTAMPTZ,
    "code_attempts" INTEGER NOT NULL DEFAULT 0,
    "codes_sent" INTEGER NOT NULL DEFAULT 0,
    "code_sent_at" TIMESTAMPTZ,

    CONSTRAINT "booking_quote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "booking_quote_booking_id_idx" ON "booking_quote"("booking_id");

-- CreateIndex
CREATE INDEX "booking_quote_organization_id_idx" ON "booking_quote"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "booking_quote_id_organization_id_key" ON "booking_quote"("id", "organization_id");

-- AddForeignKey
ALTER TABLE "booking_quote" ADD CONSTRAINT "booking_quote_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---- Hand-written: what Prisma can't say -----------------------------------------------------

-- One current quote a booking: the open one, or the accepted one, which nothing replaces.
CREATE UNIQUE INDEX "booking_quote_one_current_idx" ON "booking_quote" ("booking_id")
  WHERE "replaced_at" IS NULL;

ALTER TABLE "booking_quote"
  ADD CONSTRAINT "booking_quote_amounts_valid" CHECK (
    "total_minor" >= 0
    AND "vat_minor" BETWEEN 0 AND "total_minor"
    AND "advance_minor" BETWEEN 0 AND "total_minor"
    AND "vat_rate_bp" BETWEEN 0 AND 10000
  ),
  ADD CONSTRAINT "booking_quote_accepted_or_replaced" CHECK (
    "accepted_at" IS NULL OR "replaced_at" IS NULL
  ),
  ADD CONSTRAINT "booking_quote_code_attempts_valid" CHECK (
    "code_attempts" >= 0 AND "codes_sent" >= 0
  );

-- The accepted quote's copy is whole or absent.
ALTER TABLE "booking"
  ADD CONSTRAINT "booking_quote_whole" CHECK (
    ("quote_accepted_at" IS NULL) = ("quote" IS NULL)
    AND ("quote" IS NULL) = ("terms" IS NULL)
    AND ("quote" IS NULL) = ("total_minor" IS NULL)
    AND ("quote" IS NULL) = ("advance_minor" IS NULL)
  ),
  ADD CONSTRAINT "booking_total_valid" CHECK ("advance_minor" BETWEEN 0 AND "total_minor");
