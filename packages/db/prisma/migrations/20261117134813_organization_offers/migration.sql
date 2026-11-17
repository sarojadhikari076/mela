-- What an organisation offers (decision 670): tickets, a venue or both. Every organisation that
-- exists sells tickets, so the default is the backfill and no row is rewritten by hand.
-- CreateEnum
CREATE TYPE "organization_offers" AS ENUM ('TICKETS', 'VENUE', 'BOTH');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "offers" "organization_offers" NOT NULL DEFAULT 'TICKETS';
