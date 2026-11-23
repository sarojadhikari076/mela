-- Mela's help and rights, and its pushes (doc 12's B6; decisions 1049 and 1050).

-- Mela's pushes to buyers and families, each switched off in Account › Notifications.
ALTER TYPE "push_kind" ADD VALUE 'TICKETS_READY';
ALTER TYPE "push_kind" ADD VALUE 'EVENT_TOMORROW';
ALTER TYPE "push_kind" ADD VALUE 'EVENT_CHANGED';
ALTER TYPE "push_kind" ADD VALUE 'HOUSEHOLD_ANSWERED';
ALTER TYPE "push_kind" ADD VALUE 'BLESSING_WAITING';
ALTER TYPE "push_kind" ADD VALUE 'PROBLEM_REPLY';

-- The buyer account a problem was reported from, which follows it. A report keeps its record when
-- the account goes, as erasure has already taken the person out of it.
ALTER TABLE "issue" ADD COLUMN "reporter_user_id" UUID;

-- CreateIndex
CREATE INDEX "issue_reporter_user_id_idx" ON "issue"("reporter_user_id");

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_reporter_user_id_fkey" FOREIGN KEY ("reporter_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
