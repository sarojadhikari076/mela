-- The family's sagun ledger (doc 22, P2d; decisions 950 to 957). Owned by the gifts module. No
-- venue role reads it (rule 4); who gave, how much, how and the note are sealed at rest (954).

-- AlterEnum: the two gift permissions a host gives a delegate (decision 951). Nothing below uses
-- them, so they can be added in the same migration.
ALTER TYPE "delegate_permission" ADD VALUE 'GIFT_TABLE';
ALTER TYPE "delegate_permission" ADD VALUE 'GIFTS';

-- CreateTable
CREATE TABLE "gift" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "client_key" UUID NOT NULL,
    "written_by" UUID,
    "sealed" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "written_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "struck_at" TIMESTAMPTZ,

    CONSTRAINT "gift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "given_gift" (
    "id" UUID NOT NULL,
    "owner_phone" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "given_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "given_gift_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gift_organization_id_idx" ON "gift"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "gift_booking_id_client_key_key" ON "gift"("booking_id", "client_key");

-- CreateIndex
CREATE INDEX "given_gift_owner_phone_idx" ON "given_gift"("owner_phone");

-- AddForeignKey
ALTER TABLE "gift" ADD CONSTRAINT "gift_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: what Prisma can't say.

-- Sealed by `seal` (decision 809's format): `v1.` under the derived key, `v2.<key id>.` under the ring.
ALTER TABLE "gift"
  ADD CONSTRAINT "gift_sealed_format" CHECK ("sealed" ~ '^v[12]\.');

ALTER TABLE "given_gift"
  ADD CONSTRAINT "given_gift_sealed_format" CHECK ("sealed" ~ '^v[12]\.'),
  ADD CONSTRAINT "given_gift_owner_phone_e164" CHECK ("owner_phone" ~ '^\+[1-9][0-9]{6,14}$');
