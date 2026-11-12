-- How much of a daily limit each organisation has used (decision 497). One row per limit per UTC
-- day; a send adds to it in one statement that refuses to pass the limit.
CREATE TABLE "organization_daily_usage" (
    "organization_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "used" INTEGER NOT NULL,

    CONSTRAINT "organization_daily_usage_pkey" PRIMARY KEY ("organization_id","key","day"),
    CONSTRAINT "organization_daily_usage_used_valid" CHECK ("used" >= 0)
);

ALTER TABLE "organization_daily_usage" ADD CONSTRAINT "organization_daily_usage_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
