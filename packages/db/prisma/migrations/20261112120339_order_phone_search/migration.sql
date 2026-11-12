-- Organisers search orders by phone too, since a buyer who chose SMS may have no email (doc 14,
-- decision 448). A contains match on phone needs the same trigram index the other searched fields have.
CREATE INDEX "order_phone_idx" ON "order" USING GIN ("phone" gin_trgm_ops);
