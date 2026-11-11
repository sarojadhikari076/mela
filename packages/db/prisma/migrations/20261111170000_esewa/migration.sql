-- Rupees can be paid through eSewa too, the third payment provider (doc 14, decision 437).

ALTER TABLE "checkout" DROP CONSTRAINT "checkout_payment_provider_known";
ALTER TABLE "checkout"
  ADD CONSTRAINT "checkout_payment_provider_known"
  CHECK ("payment_provider" IN ('STRIPE', 'KHALTI', 'ESEWA'));

ALTER TABLE "order" DROP CONSTRAINT "order_payment_provider_known";
ALTER TABLE "order"
  ADD CONSTRAINT "order_payment_provider_known"
  CHECK ("payment_provider" IN ('STRIPE', 'KHALTI', 'ESEWA'));
