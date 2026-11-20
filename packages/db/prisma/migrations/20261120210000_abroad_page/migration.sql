-- The family's page from abroad and its blessings (doc 22, P2e; decisions 958 to 965). Owned by the
-- abroad module; the host manages it and anyone with its link reads it. The venue never does.

-- CreateEnum
CREATE TYPE "blessing_status" AS ENUM ('PENDING', 'SHOWN', 'HIDDEN');

-- CreateTable
CREATE TABLE "abroad_page" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT false,
    "stream_url" TEXT,
    "sagun_note" TEXT,
    "sagun_qr_key" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "abroad_page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blessing" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "blessing_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ,

    CONSTRAINT "blessing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "abroad_page_organization_id_idx" ON "abroad_page"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "abroad_page_booking_id_organization_id_key" ON "abroad_page"("booking_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "abroad_page_key_key" ON "abroad_page"("key");

-- CreateIndex
CREATE UNIQUE INDEX "abroad_page_id_organization_id_key" ON "abroad_page"("id", "organization_id");

-- CreateIndex
CREATE INDEX "blessing_page_id_status_created_at_idx" ON "blessing"("page_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "blessing_organization_id_idx" ON "blessing"("organization_id");

-- AddForeignKey
ALTER TABLE "abroad_page" ADD CONSTRAINT "abroad_page_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blessing" ADD CONSTRAINT "blessing_page_id_organization_id_fkey" FOREIGN KEY ("page_id", "organization_id") REFERENCES "abroad_page"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: what Prisma can't say.

ALTER TABLE "abroad_page"
  -- 16 random bytes, base64url (decision 959).
  ADD CONSTRAINT "abroad_page_key_shape" CHECK ("key" ~ '^[A-Za-z0-9_-]{22}$'),
  -- Only YouTube and Facebook over https (decision 960); the API checks the host exactly.
  ADD CONSTRAINT "abroad_page_stream_https" CHECK ("stream_url" IS NULL OR "stream_url" LIKE 'https://%'),
  ADD CONSTRAINT "abroad_page_sagun_note_length" CHECK ("sagun_note" IS NULL OR char_length("sagun_note") <= 500);

ALTER TABLE "blessing"
  ADD CONSTRAINT "blessing_name_length" CHECK (char_length(btrim("name")) BETWEEN 1 AND 60),
  ADD CONSTRAINT "blessing_message_length" CHECK (char_length(btrim("message")) BETWEEN 1 AND 300),
  ADD CONSTRAINT "blessing_decided_when_decided" CHECK (("status" = 'PENDING') = ("decided_at" IS NULL));
