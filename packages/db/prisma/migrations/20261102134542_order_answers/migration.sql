-- AlterTable
ALTER TABLE "checkout" ADD COLUMN     "order_answers" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "checkout_item" ADD COLUMN     "answers" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "order_answer" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "order_item_id" UUID,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_answer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_answer_order_id_idx" ON "order_answer"("order_id");

-- CreateIndex
CREATE INDEX "order_answer_order_item_id_idx" ON "order_answer"("order_item_id");

-- CreateIndex
CREATE INDEX "order_answer_organization_id_idx" ON "order_answer"("organization_id");

-- CreateIndex
CREATE INDEX "order_answer_event_id_is_sensitive_idx" ON "order_answer"("event_id", "is_sensitive");

-- AddForeignKey
ALTER TABLE "order_answer" ADD CONSTRAINT "order_answer_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_answer" ADD CONSTRAINT "order_answer_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
