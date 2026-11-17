-- A venue's halls, shifts, price card and booking terms (doc 22, P1b; decisions 672 to 674). Owned
-- by the venues module. Every link between these tables carries organization_id, so the database
-- refuses a part, rent or hall that reaches into another venue.

-- CreateEnum
CREATE TYPE "venue_add_on_unit" AS ENUM ('BOOKING', 'PLATE');

-- CreateEnum
CREATE TYPE "peak_price_kind" AS ENUM ('SAAIT_DATES', 'MONTHS');

-- CreateTable
CREATE TABLE "hall" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "seated_capacity" INTEGER NOT NULL,
    "floating_capacity" INTEGER NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hall_part" (
    "organization_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "part_id" UUID NOT NULL,

    CONSTRAINT "hall_part_pkey" PRIMARY KEY ("hall_id","part_id")
);

-- CreateTable
CREATE TABLE "shift" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hall_rent" (
    "organization_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "shift_id" UUID NOT NULL,
    "amount_minor" INTEGER NOT NULL,

    CONSTRAINT "hall_rent_pkey" PRIMARY KEY ("hall_id","shift_id")
);

-- CreateTable
CREATE TABLE "menu_package" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_per_plate_minor" INTEGER NOT NULL,
    "minimum_plates" INTEGER NOT NULL,
    "includes_hall" BOOLEAN NOT NULL DEFAULT true,
    "menu" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_add_on" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_minor" INTEGER NOT NULL,
    "per" "venue_add_on_unit" NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_add_on_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peak_price" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "applies_to" "peak_price_kind" NOT NULL,
    "months" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "uplift_bp" INTEGER NOT NULL,
    "minimum_plates" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "peak_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_terms" (
    "organization_id" UUID NOT NULL,
    "advance_bp" INTEGER NOT NULL,
    "balance_due_days" INTEGER NOT NULL,
    "hold_days" INTEGER NOT NULL,
    "guarantee_days" INTEGER NOT NULL,
    "cancellation" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "booking_terms_pkey" PRIMARY KEY ("organization_id")
);

-- CreateIndex
CREATE INDEX "hall_organization_id_idx" ON "hall"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "hall_id_organization_id_key" ON "hall"("id", "organization_id");

-- CreateIndex
CREATE INDEX "hall_part_part_id_idx" ON "hall_part"("part_id");

-- CreateIndex
CREATE INDEX "shift_organization_id_idx" ON "shift"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "shift_id_organization_id_key" ON "shift"("id", "organization_id");

-- CreateIndex
CREATE INDEX "hall_rent_shift_id_idx" ON "hall_rent"("shift_id");

-- CreateIndex
CREATE INDEX "menu_package_organization_id_idx" ON "menu_package"("organization_id");

-- CreateIndex
CREATE INDEX "venue_add_on_organization_id_idx" ON "venue_add_on"("organization_id");

-- CreateIndex
CREATE INDEX "peak_price_organization_id_idx" ON "peak_price"("organization_id");

-- AddForeignKey
ALTER TABLE "hall" ADD CONSTRAINT "hall_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_part" ADD CONSTRAINT "hall_part_hall_id_organization_id_fkey" FOREIGN KEY ("hall_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_part" ADD CONSTRAINT "hall_part_part_id_organization_id_fkey" FOREIGN KEY ("part_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift" ADD CONSTRAINT "shift_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_rent" ADD CONSTRAINT "hall_rent_hall_id_organization_id_fkey" FOREIGN KEY ("hall_id", "organization_id") REFERENCES "hall"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hall_rent" ADD CONSTRAINT "hall_rent_shift_id_organization_id_fkey" FOREIGN KEY ("shift_id", "organization_id") REFERENCES "shift"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_package" ADD CONSTRAINT "menu_package_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_add_on" ADD CONSTRAINT "venue_add_on_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peak_price" ADD CONSTRAINT "peak_price_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_terms" ADD CONSTRAINT "booking_terms_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The rules the shared schemas hold, held again by the database (rule 3 of doc 00: the database is
-- the final guard). Decisions 672 to 674.
ALTER TABLE "hall"
  ADD CONSTRAINT "hall_name_present" CHECK (btrim("name") <> ''),
  ADD CONSTRAINT "hall_capacity_valid" CHECK (
    "seated_capacity" BETWEEN 0 AND 5000 AND "floating_capacity" BETWEEN 0 AND 5000
  );

ALTER TABLE "hall_part" ADD CONSTRAINT "hall_part_not_itself" CHECK ("hall_id" <> "part_id");

-- Minutes after midnight in the venue's own clock; an end past 1440 is the next day, and a shift
-- lasts no more than a day.
ALTER TABLE "shift"
  ADD CONSTRAINT "shift_name_present" CHECK (btrim("name") <> ''),
  ADD CONSTRAINT "shift_times_valid" CHECK (
    "start_minute" BETWEEN 0 AND 1439
    AND "end_minute" > "start_minute"
    AND "end_minute" <= "start_minute" + 1440
  );

ALTER TABLE "hall_rent" ADD CONSTRAINT "hall_rent_amount_valid" CHECK ("amount_minor" >= 0);

ALTER TABLE "menu_package"
  ADD CONSTRAINT "menu_package_price_valid" CHECK ("price_per_plate_minor" > 0),
  ADD CONSTRAINT "menu_package_minimum_valid" CHECK ("minimum_plates" BETWEEN 0 AND 5000),
  ADD CONSTRAINT "menu_package_menu_length" CHECK (cardinality("menu") <= 40);

ALTER TABLE "venue_add_on" ADD CONSTRAINT "venue_add_on_price_valid" CHECK ("price_minor" > 0);

-- A rule by month names its months, 1 for Baisakh to 12 for Chaitra; a saait rule names none.
ALTER TABLE "peak_price"
  ADD CONSTRAINT "peak_price_uplift_valid" CHECK ("uplift_bp" BETWEEN 1 AND 10000),
  ADD CONSTRAINT "peak_price_minimum_valid" CHECK ("minimum_plates" BETWEEN 0 AND 5000),
  ADD CONSTRAINT "peak_price_months_valid" CHECK (
    "months" <@ ARRAY[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    AND ("applies_to" = 'MONTHS') = (cardinality("months") > 0)
  );

ALTER TABLE "booking_terms"
  ADD CONSTRAINT "booking_terms_valid" CHECK (
    "advance_bp" BETWEEN 0 AND 10000
    AND "balance_due_days" BETWEEN 0 AND 365
    AND "hold_days" BETWEEN 1 AND 60
    AND "guarantee_days" BETWEEN 0 AND 60
    AND jsonb_typeof("cancellation") = 'array'
  );
