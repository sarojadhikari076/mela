-- The country an organisation is set up in, and the zone its own records are read in (decision
-- 763). Owned by organizations. Rows made before this take the country and zone their currency
-- already implied (decision 597), so no record moves.

-- AlterTable
ALTER TABLE "organization" ADD COLUMN "country" CHAR(2),
ADD COLUMN "time_zone" TEXT;

WITH home (currency, country, zone) AS (
  VALUES
    ('NPR', 'NP', 'Asia/Kathmandu'),
    ('GBP', 'GB', 'Europe/London'),
    ('AUD', 'AU', 'Australia/Sydney'),
    ('NZD', 'NZ', 'Pacific/Auckland'),
    ('USD', 'US', 'America/New_York'),
    ('CAD', 'CA', 'America/Toronto'),
    ('EUR', 'FR', 'Europe/Paris')
)
UPDATE "organization" SET "country" = home.country, "time_zone" = home.zone
FROM home WHERE "organization"."currency" = home.currency;

UPDATE "organization" SET "country" = 'GB', "time_zone" = 'Europe/London' WHERE "country" IS NULL;

-- safe to deploy: both columns have defaults, so the running release's inserts still succeed.
-- With defaults, so the release still running while this deploys can create an organisation
-- without naming either; the new release always names both.
ALTER TABLE "organization" ALTER COLUMN "country" SET DEFAULT 'GB',
ALTER COLUMN "country" SET NOT NULL,
ALTER COLUMN "time_zone" SET DEFAULT 'Europe/London',
ALTER COLUMN "time_zone" SET NOT NULL;
