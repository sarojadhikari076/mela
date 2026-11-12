-- Find my tickets and My data take a Nepali mobile as well as an email (doc 14, decision 453), so
-- the row a code lives in is keyed on a hash of either. Renamed, not replaced, so a code already
-- emailed keeps working through the deploy: an email's hash is unchanged.
ALTER TABLE "ticket_lookup" RENAME COLUMN "email_hash" TO "contact_hash";
ALTER INDEX "ticket_lookup_email_hash_key" RENAME TO "ticket_lookup_contact_hash_key";

-- Both pages find a buyer across every organisation, from a public route anyone can call. An
-- address was found by skipping through each organisation's index, or not by an index at all.
CREATE INDEX "order_buyer_email_idx" ON "order"("email");
CREATE INDEX "checkout_email_idx" ON "checkout"("email");
CREATE INDEX "issue_reporter_email_idx" ON "issue"("reporter_email");

-- Only a number proved with a code finds anything, so only those are indexed. Prisma can't say
-- "only where", so these live here and not in the schema (doc 06, "Migrations").
CREATE INDEX "order_verified_phone_idx" ON "order"("phone") WHERE "phone_verified_at" IS NOT NULL;
CREATE INDEX "checkout_verified_phone_idx" ON "checkout"("phone") WHERE "phone_verified_at" IS NOT NULL;
