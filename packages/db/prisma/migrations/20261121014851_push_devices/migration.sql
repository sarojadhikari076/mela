-- Push for the apps (doc 23's Push; decisions 977 and 1001). Owned by the notifications module: one
-- signed-in app on one phone a person can be sent a push on, gone with its session at sign-out, and
-- the pushes each person has switched off.

-- CreateEnum
CREATE TYPE "device_app" AS ENUM ('BUSINESS', 'MOBILE');

-- CreateEnum
CREATE TYPE "device_platform" AS ENUM ('IOS', 'ANDROID');

-- CreateEnum
CREATE TYPE "push_kind" AS ENUM ('NEW_ENQUIRY', 'PAYMENT_DUE', 'MORNING_FUNCTIONS');

-- AlterTable
ALTER TABLE "user_preference" ADD COLUMN     "pushes_off" "push_kind"[] DEFAULT ARRAY[]::"push_kind"[];

-- CreateTable
CREATE TABLE "device" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "app" "device_app" NOT NULL,
    "platform" "device_platform" NOT NULL,
    "push_token" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "device_session_id_key" ON "device"("session_id");

-- CreateIndex
CREATE INDEX "device_push_token_idx" ON "device"("push_token");

-- CreateIndex
CREATE UNIQUE INDEX "device_user_id_push_token_key" ON "device"("user_id", "push_token");

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A push is written in the app's language, English or Nepali, as the dashboard is (decision 442).
ALTER TABLE "device" ADD CONSTRAINT "device_language_known" CHECK ("language" IN ('en', 'ne'));

-- Expo's token, as its SDK checks it: never anything a phone couldn't have been given.
ALTER TABLE "device" ADD CONSTRAINT "device_push_token_expo" CHECK ("push_token" ~ '^Expo(nent)?PushToken\[.+\]$');
