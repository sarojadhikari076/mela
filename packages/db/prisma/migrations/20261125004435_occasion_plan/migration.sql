-- K1.5 (doc 24, decision 1110): a function's plan, the kind's checklist timed from the day, and
-- the family's own tasks, each assigned to one of the function's members.

-- CreateEnum
CREATE TYPE "plan_task_key" AS ENUM ('FIX_DAY', 'BOOK_PANDIT', 'BOOK_VENUE', 'BOOK_PHOTO', 'BOOK_MAKEUP', 'BOOK_DECOR', 'BOOK_CATERING', 'BOOK_MUSIC', 'BUY_CLOTHES', 'BUY_PUJA_ITEMS', 'PRINT_CARDS', 'INVITE_GUESTS', 'CONFIRM_COUNT', 'PAY_BALANCES');

-- CreateTable
CREATE TABLE "plan_task" (
    "id" UUID NOT NULL,
    "occasion_id" UUID NOT NULL,
    "key" "plan_task_key",
    "title" TEXT NOT NULL DEFAULT '',
    "days_before" SMALLINT,
    "due_on" DATE,
    "assignee_id" UUID,
    "done_at" TIMESTAMPTZ,
    "position" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "plan_task_pkey" PRIMARY KEY ("id"),
    -- A template's task is worded by its key; the family's own has its words.
    CONSTRAINT "plan_task_named" CHECK ("key" IS NOT NULL OR "title" <> ''),
    CONSTRAINT "plan_task_days_before" CHECK ("days_before" IS NULL OR "days_before" >= 0)
);

-- CreateIndex
CREATE INDEX "plan_task_occasion_id_idx" ON "plan_task"("occasion_id");

-- CreateIndex
CREATE INDEX "plan_task_assignee_id_idx" ON "plan_task"("assignee_id");

-- CreateIndex
CREATE UNIQUE INDEX "plan_task_occasion_id_key_key" ON "plan_task"("occasion_id", "key");

-- AddForeignKey
ALTER TABLE "plan_task" ADD CONSTRAINT "plan_task_occasion_id_fkey" FOREIGN KEY ("occasion_id") REFERENCES "occasion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A member erased takes only the assignment: the column list keeps `occasion_id` (PostgreSQL 15+).
ALTER TABLE "plan_task" ADD CONSTRAINT "plan_task_assignee_fkey" FOREIGN KEY ("assignee_id", "occasion_id") REFERENCES "occasion_member"("id", "occasion_id") ON DELETE SET NULL ("assignee_id") ON UPDATE CASCADE;
