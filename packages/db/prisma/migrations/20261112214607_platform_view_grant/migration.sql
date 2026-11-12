-- Mela staff viewing one organisation's dashboard, read only, for a set time (decision 499).
CREATE TABLE "platform_view_grant" (
    "id" UUID NOT NULL,
    "staff_user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "viewed_paths" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "platform_view_grant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_view_grant_window_valid" CHECK ("expires_at" > "started_at"),
    CONSTRAINT "platform_view_grant_reason_given" CHECK (length(trim("reason")) >= 10)
);

CREATE INDEX "platform_view_grant_staff_user_id_started_at_idx" ON "platform_view_grant"("staff_user_id", "started_at" DESC);

-- One open view per person: starting another ends the last first.
CREATE UNIQUE INDEX "platform_view_grant_one_open" ON "platform_view_grant"("staff_user_id")
  WHERE "ended_at" IS NULL;

ALTER TABLE "platform_view_grant" ADD CONSTRAINT "platform_view_grant_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
