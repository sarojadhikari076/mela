-- Discovery, slice C1 (decisions 520 to 526). Hand-edited where Prisma cannot say what is meant:
-- the generated search column, the partial listing index, the CHECKs, and the cities, which are
-- reference data every deployment needs rather than seed data.

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "city_id" UUID,
ADD COLUMN     "venue_id" UUID;

-- Search (decision 522). Written by Postgres, so no code path can forget it. `simple` because there
-- is no Nepali stemmer and an English one would stem only half of a mixed name; the name weighs
-- most, then the summary, then where it is. Adding a stored column rewrites `event` once.
ALTER TABLE "event" ADD COLUMN "search_vector" tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('simple'::regconfig, "name"), 'A') ||
  setweight(to_tsvector('simple'::regconfig, "summary"), 'B') ||
  setweight(to_tsvector('simple'::regconfig, "venue_name" || ' ' || "city"), 'C')
) STORED;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "about" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "profile_links" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "city" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_ne" TEXT NOT NULL,
    "country_code" CHAR(2) NOT NULL,
    "timezone" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "city_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "city_id" UUID NOT NULL,
    "merged_into_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "venue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artist" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "merged_into_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "artist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_artist" (
    "event_id" UUID NOT NULL,
    "artist_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "event_artist_pkey" PRIMARY KEY ("event_id","artist_id")
);

-- CreateTable
CREATE TABLE "event_listing" (
    "event_id" UUID NOT NULL,
    "from_price_minor" INTEGER,
    "priced_at" TIMESTAMPTZ,
    "featured_rank" INTEGER,
    "featured_at" TIMESTAMPTZ,

    CONSTRAINT "event_listing_pkey" PRIMARY KEY ("event_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "city_slug_key" ON "city"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "venue_slug_key" ON "venue"("slug");

-- CreateIndex
CREATE INDEX "venue_city_id_idx" ON "venue"("city_id");

-- CreateIndex
CREATE INDEX "venue_name_idx" ON "venue" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "artist_slug_key" ON "artist"("slug");

-- CreateIndex
CREATE INDEX "artist_name_idx" ON "artist" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "event_artist_artist_id_idx" ON "event_artist"("artist_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_artist_event_id_position_key" ON "event_artist"("event_id", "position");

-- CreateIndex
CREATE INDEX "event_listing_priced_at_idx" ON "event_listing"("priced_at");

-- CreateIndex
CREATE INDEX "event_city_id_idx" ON "event"("city_id");

-- CreateIndex
CREATE INDEX "event_venue_id_idx" ON "event"("venue_id");

-- CreateIndex
CREATE INDEX "event_search_vector_idx" ON "event" USING GIN ("search_vector");

-- CreateIndex
CREATE INDEX "event_name_idx" ON "event" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "occurrence_ends_at_starts_at_idx" ON "occurrence"("ends_at", "starts_at");

-- AddForeignKey
ALTER TABLE "venue" ADD CONSTRAINT "venue_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue" ADD CONSTRAINT "venue_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist" ADD CONSTRAINT "artist_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "artist"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_artist" ADD CONSTRAINT "event_artist_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_artist" ADD CONSTRAINT "event_artist_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "artist"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_listing" ADD CONSTRAINT "event_listing_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- What a buyer can be shown, as the listing asks for it (decisions 307 and 524). The predicate is
-- fixed in code, so a partial index matches it exactly and holds only listed events, however many
-- private ones the platform carries.
CREATE INDEX "event_listed_idx" ON "event" ("city_id", "event_type")
  WHERE "status" = 'PUBLISHED' AND "is_listed" AND "discovery" = 'APPROVED' AND "taken_down_at" IS NULL;

-- The featured shelf, in the order staff gave it.
CREATE INDEX "event_listing_featured_idx" ON "event_listing" ("featured_rank")
  WHERE "featured_rank" IS NOT NULL;

ALTER TABLE "city" ADD CONSTRAINT "city_country_code_check" CHECK ("country_code" ~ '^[A-Z]{2}$');
ALTER TABLE "city" ADD CONSTRAINT "city_slug_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "venue" ADD CONSTRAINT "venue_slug_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "artist" ADD CONSTRAINT "artist_slug_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "venue" ADD CONSTRAINT "venue_not_merged_into_itself" CHECK ("merged_into_id" <> "id");
ALTER TABLE "artist" ADD CONSTRAINT "artist_not_merged_into_itself" CHECK ("merged_into_id" <> "id");
ALTER TABLE "event_artist" ADD CONSTRAINT "event_artist_position_check" CHECK ("position" >= 0);
ALTER TABLE "event_listing" ADD CONSTRAINT "event_listing_price_check" CHECK ("from_price_minor" >= 0);
ALTER TABLE "organization" ADD CONSTRAINT "organization_profile_links_check"
  CHECK (cardinality("profile_links") <= 5);
ALTER TABLE "organization" ADD CONSTRAINT "organization_about_check" CHECK (char_length("about") <= 2000);

-- The cities a listing starts with: the valley, Nepal's other large towns, and where Nepalis abroad
-- live in numbers (decision 426). Staff add more from the console. gen_random_uuid() because
-- uuidv7() needs PostgreSQL 18 (scripts/check-migrations.sh); the id's order means nothing here.
INSERT INTO "city" ("id", "slug", "name", "name_ne", "country_code", "timezone", "updated_at") VALUES
  (gen_random_uuid(), 'kathmandu', 'Kathmandu', 'काठमाडौं', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'lalitpur', 'Lalitpur', 'ललितपुर', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'bhaktapur', 'Bhaktapur', 'भक्तपुर', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'pokhara', 'Pokhara', 'पोखरा', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'chitwan', 'Chitwan', 'चितवन', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'biratnagar', 'Biratnagar', 'विराटनगर', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'butwal', 'Butwal', 'बुटवल', 'NP', 'Asia/Kathmandu', now()),
  (gen_random_uuid(), 'sydney', 'Sydney', 'सिड्नी', 'AU', 'Australia/Sydney', now()),
  (gen_random_uuid(), 'melbourne', 'Melbourne', 'मेलबर्न', 'AU', 'Australia/Melbourne', now()),
  (gen_random_uuid(), 'london', 'London', 'लन्डन', 'GB', 'Europe/London', now()),
  (gen_random_uuid(), 'new-york', 'New York', 'न्यूयोर्क', 'US', 'America/New_York', now()),
  (gen_random_uuid(), 'toronto', 'Toronto', 'टोरन्टो', 'CA', 'America/Toronto', now()),
  (gen_random_uuid(), 'tokyo', 'Tokyo', 'टोकियो', 'JP', 'Asia/Tokyo', now()),
  (gen_random_uuid(), 'doha', 'Doha', 'दोहा', 'QA', 'Asia/Qatar', now()),
  (gen_random_uuid(), 'dubai', 'Dubai', 'दुबई', 'AE', 'Asia/Dubai', now());

-- An event already typed one of these towns is placed there. Anything else waits for its organiser
-- to pick a city, and is listed meanwhile, only not under a city.
UPDATE "event" SET "city_id" = "city"."id"
  FROM "city"
  WHERE lower(btrim("event"."city")) = lower("city"."name");
