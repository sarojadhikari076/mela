-- Household passes (doc 22, P2c; decisions 930 to 933): a confirmed booking's function as a
-- private event, and each household's pass, a guest order on it. Owned by the hosts module.

-- safe to deploy: a new nullable column and a new table; the running release writes neither.
ALTER TABLE "household" ADD COLUMN "pass_order_id" UUID;

-- CreateTable
CREATE TABLE "function_event" (
    "booking_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "function_event_pkey" PRIMARY KEY ("booking_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "function_event_event_id_key" ON "function_event"("event_id");

-- CreateIndex
CREATE INDEX "function_event_organization_id_idx" ON "function_event"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "function_event_booking_id_organization_id_key" ON "function_event"("booking_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "function_event_event_id_organization_id_key" ON "function_event"("event_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "household_pass_order_id_key" ON "household"("pass_order_id");

-- AddForeignKey
ALTER TABLE "household" ADD CONSTRAINT "household_pass_order_fkey" FOREIGN KEY ("pass_order_id", "organization_id") REFERENCES "order"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "function_event" ADD CONSTRAINT "function_event_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "function_event" ADD CONSTRAINT "function_event_event_id_organization_id_fkey" FOREIGN KEY ("event_id", "organization_id") REFERENCES "event"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
