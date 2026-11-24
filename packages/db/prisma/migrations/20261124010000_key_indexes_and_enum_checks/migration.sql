-- Decision 1065, the audit's CORE-07, CORE-08 and CAT-13.
--
-- 1. An index for every foreign key that had none leading with its own column. Postgres makes no
--    index for the referencing side, so deleting a gate, an allocation, a guest import or a user
--    scanned the whole of `scan` or `order` under lock, and "the ledger lines of a payout" scanned
--    the ledger. Sparse columns are indexed only where set. Plain CREATE INDEX, not CONCURRENTLY:
--    Prisma runs a migration as one script, and every table here is still small.
CREATE INDEX "allocation_ticket_type_id_idx" ON "allocation"("ticket_type_id");
CREATE INDEX "booking_hall_id_idx" ON "booking"("hall_id");
CREATE INDEX "booking_shift_id_idx" ON "booking"("shift_id");
CREATE INDEX "event_staff_user_id_idx" ON "event_staff"("user_id");
CREATE INDEX "function_event_ticket_type_id_idx" ON "function_event"("ticket_type_id");
CREATE INDEX "invitation_inviter_id_idx" ON "invitation"("inviter_id");
CREATE INDEX "ledger_entry_payout_id_idx" ON "ledger_entry"("payout_id");
CREATE INDEX "platform_view_grant_organization_id_idx" ON "platform_view_grant"("organization_id");
CREATE INDEX "scan_gate_id_idx" ON "scan"("gate_id");
CREATE INDEX "scan_occurrence_id_idx" ON "scan"("occurrence_id");
CREATE INDEX "waitlist_entry_hall_id_idx" ON "waitlist_entry"("hall_id");
CREATE INDEX "waitlist_entry_shift_id_idx" ON "waitlist_entry"("shift_id");

CREATE INDEX "order_allocation_id_idx" ON "order"("allocation_id") WHERE "allocation_id" IS NOT NULL;
CREATE INDEX "order_guest_import_id_idx" ON "order"("guest_import_id") WHERE "guest_import_id" IS NOT NULL;
CREATE INDEX "order_sold_by_id_idx" ON "order"("sold_by_id") WHERE "sold_by_id" IS NOT NULL;
CREATE INDEX "event_cover_image_id_idx" ON "event"("cover_image_id") WHERE "cover_image_id" IS NOT NULL;
CREATE INDEX "event_logo_image_id_idx" ON "event"("logo_image_id") WHERE "logo_image_id" IS NOT NULL;
CREATE INDEX "ticket_type_image_id_idx" ON "ticket_type"("image_id") WHERE "image_id" IS NOT NULL;
CREATE INDEX "ticket_type_release_after_id_idx" ON "ticket_type"("release_after_id") WHERE "release_after_id" IS NOT NULL;
CREATE INDEX "venue_merged_into_id_idx" ON "venue"("merged_into_id") WHERE "merged_into_id" IS NOT NULL;
CREATE INDEX "artist_merged_into_id_idx" ON "artist"("merged_into_id") WHERE "merged_into_id" IS NOT NULL;

-- 2. A device's scan id is unique within its event, where the API looks for a replay, rather than
--    across Mela: an equal id at another event or in another organisation made this one's insert
--    vanish into `skipDuplicates` while the door was told "already admitted". Event ids are
--    themselves unique, so the key needs no organisation.
-- safe to deploy: the new key admits every row the old one did, so the old release's writes still fit it
CREATE UNIQUE INDEX "scan_event_id_client_id_key" ON "scan"("event_id", "client_id");
DROP INDEX "scan_client_id_key";

-- 3. Text columns that copy an enum hold only its values. `fee_mode` decides how a refund splits
--    fees, and only an ADMISSION item issues a QR code, so a mistyped value stored silently was a
--    wrong refund or a ticket that never came. CHECKs rather than a retype, so the Prisma client's
--    types and every query stay as they are. Invitations are written only by Mela's own code:
--    Better Auth's invitation endpoints are refused (`create-auth.ts`).
ALTER TABLE "order" ADD CONSTRAINT "order_fee_mode_check" CHECK ("fee_mode" IN ('ABSORB', 'PASS_ON'));
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_fee_mode_check" CHECK ("fee_mode" IN ('ABSORB', 'PASS_ON'));
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_item_type_check" CHECK ("item_type" IN ('ADMISSION', 'MERCHANDISE', 'PARKING', 'CAMPING', 'FOOD_AND_DRINK', 'UPGRADE', 'OTHER'));
ALTER TABLE "checkout_item" ADD CONSTRAINT "checkout_item_item_type_check" CHECK ("item_type" IN ('ADMISSION', 'MERCHANDISE', 'PARKING', 'CAMPING', 'FOOD_AND_DRINK', 'UPGRADE', 'OTHER'));
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_status_check" CHECK ("status" IN ('pending', 'accepted', 'revoked'));
