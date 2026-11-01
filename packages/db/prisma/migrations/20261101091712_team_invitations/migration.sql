-- AlterTable
ALTER TABLE "invitation" ADD COLUMN     "email_sent_at" TIMESTAMPTZ,
ADD COLUMN     "token_nonce" TEXT NOT NULL DEFAULT '';

-- One live invitation per address, even for two parallel requests. Prisma can't express this.
CREATE UNIQUE INDEX "invitation_one_pending_idx" ON "invitation" ("organization_id", "email") WHERE "status" = 'pending';
