-- The box office (doc 07, "Box office", decisions 456 to 458): sellers, places set aside for them,
-- and sales at the door on the same inventory, orders and tickets as online.

-- An outlet or an agent, event-scoped like door staff (decision 457).
ALTER TABLE "member" DROP CONSTRAINT "member_role_check";
ALTER TABLE "member" ADD CONSTRAINT "member_role_check"
  CHECK ("role" IN ('owner', 'admin', 'event_manager', 'finance', 'door_staff', 'seller'));

-- Places set aside for sellers. The one guard on a pool now counts them too, so neither an online
-- buyer nor another seller can take what one was promised.
ALTER TABLE "inventory_pool" ADD COLUMN "allocated" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "inventory_pool" ADD CONSTRAINT "pool_allocated_not_negative" CHECK ("allocated" >= 0);
ALTER TABLE "inventory_pool" DROP CONSTRAINT "pool_not_oversold";
ALTER TABLE "inventory_pool" ADD CONSTRAINT "pool_not_oversold"
  CHECK ("held" + "sold" + "allocated" <= "capacity");

CREATE TABLE "allocation" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "allocation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "allocation_sold_within" CHECK ("sold" >= 0 AND "sold" <= "quantity")
);

CREATE INDEX "allocation_organization_id_idx" ON "allocation"("organization_id");
CREATE INDEX "allocation_user_id_idx" ON "allocation"("user_id");
CREATE UNIQUE INDEX "allocation_id_organization_id_key" ON "allocation"("id", "organization_id");
CREATE UNIQUE INDEX "allocation_event_id_user_id_ticket_type_id_key" ON "allocation"("event_id", "user_id", "ticket_type_id");

ALTER TABLE "allocation" ADD CONSTRAINT "allocation_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_ticket_type_id_event_id_organization_id_fkey" FOREIGN KEY ("ticket_type_id", "event_id", "organization_id") REFERENCES "ticket_type"("id", "event_id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A sale at the door: the device's key for it, who sold it, how it was paid, the allocation it came
-- from, and when Mela's fee on it, which Mela never held the money for, was settled (decision 456).
ALTER TABLE "order" ADD COLUMN "allocation_id" UUID,
ADD COLUMN "box_office_key" UUID,
ADD COLUMN "door_payment" TEXT,
ADD COLUMN "fee_settled_at" TIMESTAMPTZ,
ADD COLUMN "sold_by_id" UUID;

ALTER TABLE "order" ADD CONSTRAINT "order_door_payment_known"
  CHECK ("door_payment" IS NULL OR "door_payment" IN ('CASH', 'QR', 'CARD'));
-- A box office order says how it was paid and carries its key; no other order does.
ALTER TABLE "order" ADD CONSTRAINT "order_box_office_paid" CHECK (
  ("kind" = 'BOX_OFFICE') = ("door_payment" IS NOT NULL AND "box_office_key" IS NOT NULL)
);
-- A box office buyer may give no email and no proved number: the seller hands them the ticket.
ALTER TABLE "order" DROP CONSTRAINT "order_contact_present";
ALTER TABLE "order" ADD CONSTRAINT "order_contact_present"
  CHECK ("kind" IN ('GUEST', 'BOX_OFFICE') OR "email" <> '' OR "phone_verified_at" IS NOT NULL);
-- One sale per key per organisation, so a retry on a flaky connection is the same sale.
CREATE UNIQUE INDEX "order_box_office_key" ON "order"("organization_id", "box_office_key")
  WHERE "box_office_key" IS NOT NULL;

ALTER TABLE "order" ADD CONSTRAINT "order_sold_by_id_fkey" FOREIGN KEY ("sold_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order" ADD CONSTRAINT "order_allocation_id_organization_id_fkey" FOREIGN KEY ("allocation_id", "organization_id") REFERENCES "allocation"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
