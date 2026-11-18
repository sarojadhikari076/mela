-- The organiser terms each account and organisation agreed to, by version (decision 762). Owned by
-- identity (user) and organizations (organization). Rows made before this have none, and an
-- organisation's owners are asked once to accept.

-- AlterTable
ALTER TABLE "user" ADD COLUMN "terms_version" TEXT,
ADD COLUMN "terms_accepted_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN "terms_version" TEXT,
ADD COLUMN "terms_accepted_at" TIMESTAMPTZ,
ADD COLUMN "terms_accepted_by_id" UUID;
