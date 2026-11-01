-- CreateEnum
CREATE TYPE "event_type" AS ENUM ('FESTIVAL', 'GIG', 'CONFERENCE', 'CLUB_NIGHT', 'THEATRE', 'SPORT', 'COMMUNITY', 'OTHER');

-- CreateEnum
CREATE TYPE "refund_policy" AS ENUM ('NO_REFUNDS', 'UP_TO_7_DAYS', 'UP_TO_14_DAYS', 'UP_TO_30_DAYS', 'CUSTOM');

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "event_type" "event_type" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "minimum_age" INTEGER,
ADD COLUMN     "refund_policy" "refund_policy",
ADD COLUMN     "refund_policy_details" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "summary" TEXT NOT NULL DEFAULT '';
