-- Notices from Mela on organisers' dashboards, and who has put each away (decision 500).
-- CreateEnum
CREATE TYPE "announcement_severity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "announcement_audience" AS ENUM ('EVERYONE', 'CURRENCY', 'ORGANIZATIONS');

-- CreateTable
CREATE TABLE "platform_announcement" (
    "id" UUID NOT NULL,
    "title_en" TEXT NOT NULL,
    "body_en" TEXT NOT NULL,
    "title_ne" TEXT NOT NULL,
    "body_ne" TEXT NOT NULL,
    "severity" "announcement_severity" NOT NULL,
    "audience" "announcement_audience" NOT NULL,
    "currency" CHAR(3),
    "organization_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_dismissal" (
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "dismissed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_dismissal_pkey" PRIMARY KEY ("announcement_id","user_id")
);

-- CreateIndex
CREATE INDEX "platform_announcement_ends_at_idx" ON "platform_announcement"("ends_at");

-- AddForeignKey
ALTER TABLE "announcement_dismissal" ADD CONSTRAINT "announcement_dismissal_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "platform_announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Decision 500: a notice names who sees it the way its audience says, and ends after it starts.
ALTER TABLE "platform_announcement"
  ADD CONSTRAINT "platform_announcement_window_valid" CHECK ("ends_at" > "starts_at"),
  ADD CONSTRAINT "platform_announcement_currency_named" CHECK (
    ("audience" = 'CURRENCY') = ("currency" IS NOT NULL)
  ),
  ADD CONSTRAINT "platform_announcement_organizations_named" CHECK (
    ("audience" = 'ORGANIZATIONS') = (cardinality("organization_ids") > 0)
  );
