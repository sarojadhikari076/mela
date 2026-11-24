-- The vendor waitlist (decision 1104, doc 24's K0): vendors who ask to hear when Mela opens to
-- them, from the storefront's `/vendors` page or the owner's visits. One row a number.

CREATE TYPE "vendor_category" AS ENUM ('VENUE', 'PHOTO_VIDEO', 'MAKEUP_MEHENDI', 'DRESS_TAILOR', 'DECOR_TENT', 'CATERING', 'MUSIC', 'PANDIT', 'OTHER');

CREATE TYPE "vendor_area" AS ENUM ('KATHMANDU', 'LALITPUR', 'BHAKTAPUR', 'ELSEWHERE');

CREATE TYPE "vendor_interest_source" AS ENUM ('WEB', 'VISIT');

CREATE TABLE "vendor_interest" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "business" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "categories" "vendor_category"[] NOT NULL,
    "area" "vendor_area" NOT NULL,
    "town" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "source" "vendor_interest_source" NOT NULL DEFAULT 'WEB',
    "language" TEXT NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "vendor_interest_pkey" PRIMARY KEY ("id"),
    -- What the form refuses, held here too: at least one service, a known language, and the town
    -- of a vendor based outside the Valley.
    CONSTRAINT "vendor_interest_has_category" CHECK (cardinality("categories") >= 1),
    CONSTRAINT "vendor_interest_language_known" CHECK ("language" IN ('en', 'ne')),
    CONSTRAINT "vendor_interest_town_outside_valley" CHECK ("area" <> 'ELSEWHERE' OR "town" <> '')
);

CREATE UNIQUE INDEX "vendor_interest_phone_key" ON "vendor_interest"("phone");

CREATE INDEX "vendor_interest_created_at_idx" ON "vendor_interest"("created_at");
