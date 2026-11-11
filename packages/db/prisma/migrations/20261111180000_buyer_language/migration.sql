-- The buyer's language, English or Nepali, on a checkout and on the order it becomes
-- (doc 14, decision 440). Every row so far was made in English.

ALTER TABLE "checkout" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_language_known" CHECK ("language" IN ('en', 'ne'));

ALTER TABLE "order" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "order" ADD CONSTRAINT "order_language_known" CHECK ("language" IN ('en', 'ne'));
