-- The language someone reported a problem in, English or Nepali (doc 14, decisions 441 and 442),
-- so the organiser's replies reach them in it. Every report so far was made in English.

ALTER TABLE "issue" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "issue" ADD CONSTRAINT "issue_language_known" CHECK ("language" IN ('en', 'ne'));
