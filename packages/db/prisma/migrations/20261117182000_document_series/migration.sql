-- Decision 720: `invoice_sequence` numbers each kind of document on a series of its own, so a
-- venue's receipts (decision 664) count from 1 in each fiscal year beside its buyers' invoices.

-- CreateEnum
CREATE TYPE "document_series" AS ENUM ('INVOICE', 'RECEIPT');

-- Every row there is today numbers invoices, so it joins the invoice series with its last number
-- as it was: the next invoice of each organisation and year takes the number it would have.
ALTER TABLE "invoice_sequence" ADD COLUMN "series" "document_series" NOT NULL DEFAULT 'INVOICE';

-- Then every caller names its series, so a receipt can never take an invoice's number by default.
ALTER TABLE "invoice_sequence" ALTER COLUMN "series" DROP DEFAULT;

-- safe to deploy: only the old release's invoices in the minute it takes to replace it fail.
-- The old release's `ON CONFLICT (organization_id, fiscal_year)` names this key, so an invoice it
-- issues between this statement and its own replacement fails, and the payment around it rolls
-- back with it, as any failed confirmation does. Mela has no paying organisers yet (decision 614),
-- and a release replaces the API within minutes of migrating. Two steps can't avoid it: a key
-- still unique on (organization_id, fiscal_year) would refuse a receipt in any year with invoices.
ALTER TABLE "invoice_sequence" DROP CONSTRAINT "invoice_sequence_pkey",
ADD CONSTRAINT "invoice_sequence_pkey" PRIMARY KEY ("organization_id", "series", "fiscal_year");
