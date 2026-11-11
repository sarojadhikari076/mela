-- The language a person reads the dashboard in, English or Nepali (doc 14, decision 442). On the
-- account, so it follows them to any device. Everyone so far has read it in English.

ALTER TABLE "user" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "user" ADD CONSTRAINT "user_language_known" CHECK ("language" IN ('en', 'ne'));
