-- ADR 0015: one passwordless way in for everyone, and invitations that reach a guest wherever they
-- are. Sessions say how they were signed in and when they passed two-step; passwords go; contacts
-- and households keep an address; a household remembers how Mela sent its invitation; a function
-- gets the key of its public invitation.

ALTER TABLE "session" ADD COLUMN "sign_in_method" TEXT,
ADD COLUMN "two_step_at" TIMESTAMPTZ;

ALTER TABLE "session" ADD CONSTRAINT "session_sign_in_method_check" CHECK ("sign_in_method" IS NULL OR "sign_in_method" IN ('CODE', 'GOOGLE', 'APPLE'));

-- No password signs anyone in any more (ADR 0015). Every account keeps its address or mobile, and
-- whoever reached it by Google or Apple keeps that too, so nobody loses their way in.
DELETE FROM "account" WHERE "provider_id" = 'credential';

ALTER TABLE "contact" ADD COLUMN "email" TEXT;

-- Lower case, as every stored address is, and short enough to be one.
ALTER TABLE "contact" ADD CONSTRAINT "contact_email_check" CHECK ("email" IS NULL OR ("email" = lower("email") AND char_length("email") BETWEEN 3 AND 254 AND "email" LIKE '%_@_%'));

CREATE TYPE "invitation_channel" AS ENUM ('APP', 'EMAIL', 'SMS');

ALTER TABLE "household" ADD COLUMN "email" TEXT,
ADD COLUMN "invited_at" TIMESTAMPTZ,
ADD COLUMN "invited_via" "invitation_channel";

ALTER TABLE "household" ADD CONSTRAINT "household_email_check" CHECK ("email" IS NULL OR ("email" = lower("email") AND char_length("email") BETWEEN 3 AND 254 AND "email" LIKE '%_@_%'));

-- Sent says how, and how says it was sent.
ALTER TABLE "household" ADD CONSTRAINT "household_invited_check" CHECK (("invited_at" IS NULL) = ("invited_via" IS NULL));

CREATE INDEX "household_phone_idx" ON "household"("phone");

CREATE INDEX "household_email_idx" ON "household"("email");

ALTER TABLE "occasion" ADD COLUMN "invite_code" TEXT;

CREATE UNIQUE INDEX "occasion_invite_code_key" ON "occasion"("invite_code");

ALTER TYPE "push_kind" ADD VALUE 'INVITATION';
