-- A box office sale is an order of its own kind (doc 14, decision 456). On its own, because
-- Postgres can't use a new enum value in the transaction that adds it, and the next migration's
-- CHECKs name it.
ALTER TYPE "order_kind" ADD VALUE 'BOX_OFFICE';
