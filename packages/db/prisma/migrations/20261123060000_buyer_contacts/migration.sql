-- Buyer accounts (ADR 0012, decision 1033). Owned by the buyers module: the addresses and mobiles
-- an account proved with a code, through which it reaches orders and family pages. One account
-- holds a contact at a time.

-- CreateEnum
CREATE TYPE "buyer_contact_kind" AS ENUM ('EMAIL', 'PHONE');

-- CreateTable
CREATE TABLE "buyer_contact" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "buyer_contact_kind" NOT NULL,
    "value" TEXT NOT NULL,
    "proved_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "buyer_contact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "buyer_contact_user_id_idx" ON "buyer_contact"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "buyer_contact_kind_value_key" ON "buyer_contact"("kind", "value");

-- AddForeignKey
ALTER TABLE "buyer_contact" ADD CONSTRAINT "buyer_contact_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
