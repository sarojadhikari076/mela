-- Doc 03 asks for listing to be opt-in. Until now, staff approval alone put an event on the home
-- page and in the sitemap, so a private event published for a direct link could be listed without
-- its organiser ever asking.
--
-- Off by default, and backfilled for events already approved, so nothing that is listed today
-- disappears when this deploys.

ALTER TABLE "event" ADD COLUMN "is_listed" BOOLEAN NOT NULL DEFAULT false;

UPDATE "event" SET "is_listed" = true WHERE "discovery" = 'APPROVED';
