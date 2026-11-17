-- CreateEnum
CREATE TYPE "saait_kind" AS ENUM ('MARRIAGE', 'BRATABANDHA', 'PASNI');

-- CreateTable
CREATE TABLE "saait_date" (
    "id" UUID NOT NULL,
    "kind" "saait_kind" NOT NULL,
    "date" DATE NOT NULL,
    "bs_year" SMALLINT NOT NULL,
    "bs_month" SMALLINT NOT NULL,
    "bs_day" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saait_date_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saait_date_date_idx" ON "saait_date"("date");

-- CreateIndex
CREATE UNIQUE INDEX "saait_date_kind_date_key" ON "saait_date"("kind", "date");

-- CreateIndex
CREATE UNIQUE INDEX "saait_date_kind_bs_year_bs_month_bs_day_key" ON "saait_date"("kind", "bs_year", "bs_month", "bs_day");

-- A month is 1 (Baisakh) to 12 (Chaitra), and the longest has 32 days. Whether the month has the
-- day is the converter's to say, which the console checks before it writes.
ALTER TABLE "saait_date" ADD CONSTRAINT "saait_date_bs_day_valid" CHECK (
  "bs_year" BETWEEN 2000 AND 2090
  AND "bs_month" BETWEEN 1 AND 12
  AND "bs_day" BETWEEN 1 AND 32
);

-- BS 2083's 41 marriage dates (decision 676), as Hamro Patro and Merokalam list them; the two
-- agree. Later years, and bratabandha and pasni, are entered by staff in the console.
INSERT INTO "saait_date" ("id", "kind", "bs_year", "bs_month", "bs_day", "date")
SELECT gen_random_uuid(), 'MARRIAGE', "bs_year", "bs_month", "bs_day", "date"::date
FROM (VALUES
  (2083, 1, 7, '2026-04-20'),
  (2083, 1, 8, '2026-04-21'),
  (2083, 1, 22, '2026-05-05'),
  (2083, 1, 23, '2026-05-06'),
  (2083, 1, 24, '2026-05-07'),
  (2083, 1, 25, '2026-05-08'),
  (2083, 1, 30, '2026-05-13'),
  (2083, 1, 31, '2026-05-14'),
  (2083, 3, 9, '2026-06-23'),
  (2083, 3, 13, '2026-06-27'),
  (2083, 3, 14, '2026-06-28'),
  (2083, 3, 15, '2026-06-29'),
  (2083, 3, 17, '2026-07-01'),
  (2083, 3, 18, '2026-07-02'),
  (2083, 3, 23, '2026-07-07'),
  (2083, 8, 9, '2026-11-25'),
  (2083, 8, 10, '2026-11-26'),
  (2083, 8, 16, '2026-12-02'),
  (2083, 8, 17, '2026-12-03'),
  (2083, 8, 19, '2026-12-05'),
  (2083, 8, 24, '2026-12-10'),
  (2083, 8, 25, '2026-12-11'),
  (2083, 8, 26, '2026-12-12'),
  (2083, 10, 4, '2027-01-18'),
  (2083, 10, 12, '2027-01-26'),
  (2083, 10, 15, '2027-01-29'),
  (2083, 10, 19, '2027-02-02'),
  (2083, 10, 20, '2027-02-03'),
  (2083, 10, 27, '2027-02-10'),
  (2083, 11, 3, '2027-02-15'),
  (2083, 11, 4, '2027-02-16'),
  (2083, 11, 11, '2027-02-23'),
  (2083, 11, 12, '2027-02-24'),
  (2083, 11, 15, '2027-02-27'),
  (2083, 11, 16, '2027-02-28'),
  (2083, 11, 17, '2027-03-01'),
  (2083, 11, 18, '2027-03-02'),
  (2083, 11, 20, '2027-03-04'),
  (2083, 11, 25, '2027-03-09'),
  (2083, 11, 26, '2027-03-10'),
  (2083, 11, 30, '2027-03-14')
) AS "saait" ("bs_year", "bs_month", "bs_day", "date");
