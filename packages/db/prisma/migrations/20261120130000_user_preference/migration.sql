-- A person's own choices, apart from any organisation's (decisions 845 and 846). Owned by
-- identity. No row is every default: Home to open on, every email on. Only the emails switched
-- off are stored, so a kind added later starts on for everyone.

-- CreateEnum
CREATE TYPE "start_page" AS ENUM ('HOME', 'EVENTS', 'CALENDAR', 'BOOKINGS');

-- CreateEnum
CREATE TYPE "notification_kind" AS ENUM ('URGENT_ISSUE', 'PUBLISH_FAILED', 'REFUNDS_OWED', 'PAYOUT_SENT');

-- CreateTable
CREATE TABLE "user_preference" (
    "user_id" UUID NOT NULL,
    "start_page" "start_page" NOT NULL DEFAULT 'HOME',
    "emails_off" "notification_kind"[] DEFAULT ARRAY[]::"notification_kind"[],
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "user_preference_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "user_preference" ADD CONSTRAINT "user_preference_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
