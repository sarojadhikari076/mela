-- How buyers and families reach the organiser, set in Settings › General (decision 766). Owned
-- by organizations. Empty until set, and shown only where it is.

-- AlterTable
ALTER TABLE "organization" ADD COLUMN "support_email" TEXT NOT NULL DEFAULT '',
ADD COLUMN "support_phone" TEXT NOT NULL DEFAULT '';
