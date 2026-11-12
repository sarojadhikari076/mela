-- Platform settings and each organisation's terms with Mela (decisions 490 to 495).

-- btree_gist lets one exclusion constraint compare the organisation and currency with = and the
-- time ranges with &&, so two fee overrides for one currency can never overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "trust_level" AS ENUM ('NEW', 'STANDARD', 'TRUSTED');

-- A checkout carries the fee schedule and SMS prices it was opened on. The ones already open were
-- opened on the code's defaults (decision 432 and 453), which these are, copied once.
ALTER TABLE "checkout"
  ADD COLUMN "fee_percent_bp" INTEGER,
  ADD COLUMN "fee_fixed_minor" INTEGER,
  ADD COLUMN "fee_cap_minor" INTEGER,
  ADD COLUMN "sms_fee_home_minor" INTEGER,
  ADD COLUMN "sms_fee_abroad_minor" INTEGER;

UPDATE "checkout" SET
  "fee_percent_bp" = CASE "currency" WHEN 'GBP' THEN 150 WHEN 'AUD' THEN 150 WHEN 'NPR' THEN 500 END,
  "fee_fixed_minor" = CASE "currency" WHEN 'GBP' THEN 35 WHEN 'AUD' THEN 65 WHEN 'NPR' THEN 0 END,
  "fee_cap_minor" = CASE "currency" WHEN 'GBP' THEN 500 WHEN 'AUD' THEN 1000 WHEN 'NPR' THEN 100000 END,
  "sms_fee_home_minor" = CASE "currency" WHEN 'GBP' THEN 25 WHEN 'AUD' THEN 40 WHEN 'NPR' THEN 1000 END,
  "sms_fee_abroad_minor" = CASE "currency" WHEN 'GBP' THEN 40 WHEN 'AUD' THEN 70 WHEN 'NPR' THEN 5000 END;

-- A currency missing above fails here, loudly, rather than pricing a checkout at nothing.
ALTER TABLE "checkout"
  ALTER COLUMN "fee_percent_bp" SET NOT NULL,
  ALTER COLUMN "fee_fixed_minor" SET NOT NULL,
  ALTER COLUMN "fee_cap_minor" SET NOT NULL,
  ADD CONSTRAINT "checkout_fee_schedule_valid" CHECK (
    "fee_percent_bp" BETWEEN 0 AND 10000 AND "fee_fixed_minor" >= 0 AND "fee_cap_minor" >= 0
  ),
  ADD CONSTRAINT "checkout_sms_fees_valid" CHECK (
    ("sms_fee_home_minor" IS NULL) = ("sms_fee_abroad_minor" IS NULL)
    AND COALESCE("sms_fee_home_minor", 0) >= 0
    AND COALESCE("sms_fee_abroad_minor", 0) >= 0
  );

-- The schedule an order was charged on. Orders from before this are left null rather than
-- guessed: older pricing versions may have charged something else.
ALTER TABLE "order"
  ADD COLUMN "fee_percent_bp" INTEGER,
  ADD COLUMN "fee_fixed_minor" INTEGER,
  ADD COLUMN "fee_cap_minor" INTEGER,
  ADD CONSTRAINT "order_fee_schedule_valid" CHECK (
    ("fee_percent_bp" IS NULL AND "fee_fixed_minor" IS NULL AND "fee_cap_minor" IS NULL)
    OR (
      "fee_percent_bp" BETWEEN 0 AND 10000 AND "fee_fixed_minor" >= 0 AND "fee_cap_minor" >= 0
    )
  );

CREATE TABLE "platform_setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_by_id" UUID NOT NULL,
    "updated_by_name" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_setting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "organization_policy" (
    "organization_id" UUID NOT NULL,
    "trust_level" "trust_level" NOT NULL DEFAULT 'NEW',
    "limit_overrides" JSONB NOT NULL DEFAULT '{}',
    "feature_overrides" JSONB NOT NULL DEFAULT '{}',
    "payout_hold_days" INTEGER,
    "advance_limits" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_policy_pkey" PRIMARY KEY ("organization_id"),
    CONSTRAINT "organization_policy_overrides_are_objects" CHECK (
      jsonb_typeof("limit_overrides") = 'object'
      AND jsonb_typeof("feature_overrides") = 'object'
      AND jsonb_typeof("advance_limits") = 'object'
    ),
    CONSTRAINT "organization_policy_hold_valid" CHECK ("payout_hold_days" BETWEEN 0 AND 90)
);

CREATE TABLE "organization_fee_override" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "percent_bp" INTEGER NOT NULL,
    "fixed_minor" INTEGER NOT NULL,
    "cap_minor" INTEGER NOT NULL,
    "valid_from" TIMESTAMPTZ NOT NULL,
    "valid_to" TIMESTAMPTZ,
    "reason" TEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_fee_override_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "organization_fee_override_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$'),
    CONSTRAINT "organization_fee_override_percent_valid" CHECK ("percent_bp" BETWEEN 0 AND 10000),
    CONSTRAINT "organization_fee_override_fixed_valid" CHECK ("fixed_minor" >= 0),
    CONSTRAINT "organization_fee_override_cap_valid" CHECK ("cap_minor" >= 0),
    CONSTRAINT "organization_fee_override_window_valid" CHECK (
      "valid_to" IS NULL OR "valid_to" > "valid_from"
    ),
    CONSTRAINT "organization_fee_override_reason_given" CHECK (length(trim("reason")) >= 10),
    CONSTRAINT "organization_fee_override_no_overlap" EXCLUDE USING gist (
      "organization_id" WITH =,
      "currency" WITH =,
      tstzrange("valid_from", "valid_to") WITH &&
    )
);

CREATE INDEX "organization_fee_override_organization_id_currency_valid_fr_idx" ON "organization_fee_override"("organization_id", "currency", "valid_from");

ALTER TABLE "organization_policy" ADD CONSTRAINT "organization_policy_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "organization_fee_override" ADD CONSTRAINT "organization_fee_override_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- An organisation that was already selling is established, so it starts STANDARD; one made from
-- now on has no row, which reads as NEW (decision 491).
INSERT INTO "organization_policy" ("organization_id", "trust_level")
SELECT "id", 'STANDARD' FROM "organization";
