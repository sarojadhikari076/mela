-- A box office order has no checkout and isn't free (decision 456), which two older CHECKs, written
-- when every order was a sale through checkout or a free guest, didn't allow.
ALTER TABLE "order" DROP CONSTRAINT "order_checkout_unless_guest";
ALTER TABLE "order" ADD CONSTRAINT "order_checkout_unless_guest"
  CHECK ("kind" IN ('GUEST', 'BOX_OFFICE') OR "checkout_id" IS NOT NULL);
ALTER TABLE "order" DROP CONSTRAINT "order_guest_is_free";
ALTER TABLE "order" ADD CONSTRAINT "order_guest_is_free"
  CHECK ("kind" <> 'GUEST' OR ("total_minor" = 0 AND "payment_reference" IS NULL));
