-- Order search is a contains match, which only a trigram index can serve.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- DropIndex
DROP INDEX "order_event_id_idx";

-- CreateIndex
CREATE INDEX "order_event_id_paid_at_id_idx" ON "order"("event_id", "paid_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "order_organization_id_paid_at_id_idx" ON "order"("organization_id", "paid_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "order_organization_id_email_idx" ON "order"("organization_id", "email");

-- CreateIndex
CREATE INDEX "order_code_idx" ON "order" USING GIN ("code" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "order_email_idx" ON "order" USING GIN ("email" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "order_first_name_idx" ON "order" USING GIN ("first_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "order_last_name_idx" ON "order" USING GIN ("last_name" gin_trgm_ops);

