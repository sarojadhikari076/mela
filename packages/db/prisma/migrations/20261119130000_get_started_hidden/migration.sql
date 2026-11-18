-- When a member hid the home's Get started card, per organisation (decision 765). Owned by
-- organizations. Null for everyone until they choose to.

-- AlterTable
ALTER TABLE "member" ADD COLUMN "get_started_hidden_at" TIMESTAMPTZ;
