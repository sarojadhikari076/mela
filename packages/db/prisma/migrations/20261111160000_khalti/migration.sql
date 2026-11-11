-- Rupees are paid through Khalti, the second payment provider (doc 14, decision 436).

ALTER TABLE "checkout" DROP CONSTRAINT "checkout_payment_provider_known";
ALTER TABLE "checkout"
  ADD CONSTRAINT "checkout_payment_provider_known" CHECK ("payment_provider" IN ('STRIPE', 'KHALTI'));

ALTER TABLE "order" DROP CONSTRAINT "order_payment_provider_known";
ALTER TABLE "order"
  ADD CONSTRAINT "order_payment_provider_known" CHECK ("payment_provider" IN ('STRIPE', 'KHALTI'));

-- Where the buyer finishes a payment on the provider's own page. Khalti can't cancel a payment
-- link, so pressing Pay again has to go back to the one that is open rather than start a second.
ALTER TABLE "checkout" ADD COLUMN "payment_url" TEXT;
