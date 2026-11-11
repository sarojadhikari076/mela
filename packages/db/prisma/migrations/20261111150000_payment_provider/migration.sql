-- Payments go through a provider seam (doc 14, decision 434). A checkout and an order say which
-- provider took the money, its reference there, and the account it landed in, so nothing that
-- reads them assumes Stripe. Stripe is the only provider so far.

-- A checkout keeps the account its payment was started on, so cancelling or reconciling it asks
-- the account that holds it even after the organiser has reconnected Stripe.
ALTER TABLE "checkout" RENAME COLUMN "payment_intent_id" TO "payment_reference";
ALTER TABLE "checkout"
  ADD COLUMN "payment_provider" TEXT,
  ADD COLUMN "payment_account_id" TEXT;

-- The organisation's current account is the best record there is of where an earlier payment
-- started. Only checkouts still mid-payment need it, and those are minutes old.
UPDATE "checkout" c
SET "payment_provider" = 'STRIPE',
    "payment_account_id" = (
      SELECT a."stripe_account_id" FROM "payment_account" a WHERE a."organization_id" = c."organization_id"
    )
WHERE c."payment_reference" IS NOT NULL;

DROP INDEX "checkout_payment_intent_id_key";
CREATE UNIQUE INDEX "checkout_payment_provider_payment_reference_key"
  ON "checkout"("payment_provider", "payment_reference");

ALTER TABLE "checkout"
  ADD CONSTRAINT "checkout_payment_provider_known" CHECK ("payment_provider" IN ('STRIPE')),
  ADD CONSTRAINT "checkout_payment_named" CHECK (("payment_provider" IS NULL) = ("payment_reference" IS NULL));

ALTER TABLE "order" RENAME COLUMN "payment_intent_id" TO "payment_reference";
ALTER TABLE "order" RENAME COLUMN "stripe_account_id" TO "payment_account_id";
ALTER TABLE "order" ADD COLUMN "payment_provider" TEXT;

UPDATE "order" SET "payment_provider" = 'STRIPE' WHERE "payment_reference" IS NOT NULL;

DROP INDEX "order_payment_intent_id_key";
CREATE UNIQUE INDEX "order_payment_provider_payment_reference_key"
  ON "order"("payment_provider", "payment_reference");

ALTER TABLE "order"
  ADD CONSTRAINT "order_payment_provider_known" CHECK ("payment_provider" IN ('STRIPE')),
  ADD CONSTRAINT "order_payment_named" CHECK (("payment_provider" IS NULL) = ("payment_reference" IS NULL));

ALTER TABLE "refund" RENAME COLUMN "stripe_refund_id" TO "provider_refund_id";
ALTER INDEX "refund_stripe_refund_id_key" RENAME TO "refund_provider_refund_id_key";
