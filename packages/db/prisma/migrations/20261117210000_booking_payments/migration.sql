-- Doc 22's P1f, decisions 722 to 726: a booking's payment schedule, the payments its venue records,
-- and the receipts it issues once a cashier has seen the money. Money the family paid the venue
-- itself (decision 663): nothing here is a ledger entry. And `message.booking_id` gets the foreign
-- key decision 721 left for when `booking` existed.

-- CreateEnum
CREATE TYPE "instalment_stage" AS ENUM ('ADVANCE', 'INSTALMENT', 'BALANCE');
-- CreateEnum
CREATE TYPE "booking_payment_method" AS ENUM ('CASH', 'QR', 'BANK', 'CHEQUE', 'WALLET');
-- CreateEnum
CREATE TYPE "booking_payment_status" AS ENUM ('RECORDED', 'CONFIRMED', 'VOIDED');
-- CreateTable
CREATE TABLE "booking_instalment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "stage" "instalment_stage" NOT NULL,
    "sequence" INTEGER NOT NULL,
    "due_on" DATE NOT NULL,
    "payer" TEXT NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "booking_instalment_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "booking_payment" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "client_key" TEXT NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "method" "booking_payment_method" NOT NULL,
    "payer" TEXT NOT NULL,
    "reference" TEXT,
    "venue_bill_number" TEXT,
    "status" "booking_payment_status" NOT NULL DEFAULT 'RECORDED',
    "received_by_id" UUID NOT NULL,
    "received_by_name" TEXT NOT NULL,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_by_id" UUID,
    "confirmed_by_name" TEXT,
    "confirmed_at" TIMESTAMPTZ,
    "voided_by_name" TEXT,
    "voided_at" TIMESTAMPTZ,
    "void_reason" TEXT,
    CONSTRAINT "booking_payment_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "receipt" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "fiscal_year" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL,
    "facts" JSONB NOT NULL,
    "voided_at" TIMESTAMPTZ,
    "void_reason" TEXT,
    CONSTRAINT "receipt_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "booking_instalment_booking_id_idx" ON "booking_instalment"("booking_id");
-- CreateIndex
CREATE INDEX "booking_instalment_organization_id_due_on_idx" ON "booking_instalment"("organization_id", "due_on");
-- CreateIndex
CREATE INDEX "booking_payment_organization_id_recorded_at_idx" ON "booking_payment"("organization_id", "recorded_at");
-- CreateIndex
CREATE UNIQUE INDEX "booking_payment_booking_id_client_key_key" ON "booking_payment"("booking_id", "client_key");
-- CreateIndex
CREATE UNIQUE INDEX "booking_payment_id_organization_id_key" ON "booking_payment"("id", "organization_id");
-- CreateIndex
CREATE INDEX "receipt_booking_id_idx" ON "receipt"("booking_id");
-- CreateIndex
CREATE UNIQUE INDEX "receipt_payment_id_organization_id_key" ON "receipt"("payment_id", "organization_id");
-- CreateIndex
CREATE UNIQUE INDEX "receipt_organization_id_fiscal_year_number_key" ON "receipt"("organization_id", "fiscal_year", "number");
-- AddForeignKey
ALTER TABLE "booking_instalment" ADD CONSTRAINT "booking_instalment_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_payment_id_organization_id_fkey" FOREIGN KEY ("payment_id", "organization_id") REFERENCES "booking_payment"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_booking_id_organization_id_fkey" FOREIGN KEY ("booking_id", "organization_id") REFERENCES "booking"("id", "organization_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- A booking's texts (decision 727): a receipt, a reminder, a waitlist's slot freed, and P1e's
-- quote link and the code that accepts it, each recorded against the booking and counted once.
ALTER TABLE "message" DROP CONSTRAINT "message_purpose_known";
ALTER TABLE "message" ADD CONSTRAINT "message_purpose_known" CHECK ("purpose" IN
  ('CODE', 'TICKETS', 'RESEND', 'RECEIPT', 'REMINDER', 'WAITLIST', 'QUOTE', 'QUOTE_CODE'));
ALTER TABLE "message" DROP CONSTRAINT "message_belongs";
ALTER TABLE "message" ADD CONSTRAINT "message_belongs" CHECK (
  ("purpose" = 'CODE' AND "event_id" IS NOT NULL AND "checkout_id" IS NOT NULL)
  OR ("purpose" IN ('TICKETS', 'RESEND') AND "event_id" IS NOT NULL AND "order_id" IS NOT NULL)
  OR ("purpose" IN ('RECEIPT', 'REMINDER', 'WAITLIST', 'QUOTE', 'QUOTE_CODE')
    AND "booking_id" IS NOT NULL
    AND "send_key" IS NOT NULL AND "order_id" IS NULL AND "checkout_id" IS NULL)
);

-- An instalment is part of a schedule that adds up (decision 722), always something to pay.
ALTER TABLE "booking_instalment" ADD CONSTRAINT "booking_instalment_amount_positive"
  CHECK ("amount_minor" > 0 AND "sequence" > 0);
ALTER TABLE "booking_instalment" ADD CONSTRAINT "booking_instalment_payer_named"
  CHECK (length(btrim("payer")) BETWEEN 1 AND 80);

-- A payment is money, in the venue's currency, from someone named (decision 724).
ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_amount_positive"
  CHECK ("amount_minor" > 0);
ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_currency_code"
  CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_payer_named"
  CHECK (length(btrim("payer")) BETWEEN 1 AND 80);
-- Each state has exactly its own facts: confirmed by someone at a time, or voided with a reason.
ALTER TABLE "booking_payment" ADD CONSTRAINT "booking_payment_state_recorded" CHECK (
  ("status" = 'RECORDED' AND "confirmed_at" IS NULL AND "voided_at" IS NULL)
  OR ("status" = 'CONFIRMED' AND "confirmed_at" IS NOT NULL AND "confirmed_by_id" IS NOT NULL
    AND "confirmed_by_name" IS NOT NULL AND "voided_at" IS NULL)
  OR ("status" = 'VOIDED' AND "voided_at" IS NOT NULL AND "voided_by_name" IS NOT NULL
    AND length(btrim(coalesce("void_reason", ''))) >= 3)
);

-- A receipt's number is its series' (decision 720), and its amount is its payment's.
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_number_positive" CHECK ("number" > 0);
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_fiscal_year"
  CHECK ("fiscal_year" ~ '^[0-9]{4}/[0-9]{2}$');
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_voided_with_reason"
  CHECK (("voided_at" IS NULL) = ("void_reason" IS NULL));

-- A payment is never deleted, and a receipt never deleted or changed: only voided, once, with a
-- reason (decisions 664 and 724).
CREATE FUNCTION "booking_payment_is_kept"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'a booking payment is voided, never deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "booking_payment_no_delete"
  BEFORE DELETE ON "booking_payment"
  FOR EACH ROW EXECUTE FUNCTION "booking_payment_is_kept"();

-- Its money never changes once recorded, and it moves only RECORDED -> CONFIRMED, or RECORDED or
-- CONFIRMED -> VOIDED: what a receipt says can't be changed underneath it.
CREATE FUNCTION "booking_payment_moves_forward"() RETURNS trigger AS $$
BEGIN
  IF (to_jsonb(NEW) - 'status' - 'confirmed_by_id' - 'confirmed_by_name' - 'confirmed_at'
        - 'venue_bill_number' - 'voided_by_name' - 'voided_at' - 'void_reason')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'status' - 'confirmed_by_id' - 'confirmed_by_name' - 'confirmed_at'
        - 'venue_bill_number' - 'voided_by_name' - 'voided_at' - 'void_reason') THEN
    RAISE EXCEPTION 'a booking payment''s money never changes';
  END IF;

  IF NOT ((OLD."status" = 'RECORDED' AND NEW."status" IN ('CONFIRMED', 'VOIDED'))
       OR (OLD."status" = 'CONFIRMED' AND NEW."status" = 'VOIDED')) THEN
    RAISE EXCEPTION 'a booking payment moves only from recorded to confirmed, or to voided';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "booking_payment_forward_only"
  BEFORE UPDATE ON "booking_payment"
  FOR EACH ROW EXECUTE FUNCTION "booking_payment_moves_forward"();

-- A receipt is issued for a confirmed payment, of its booking and for its amount.
CREATE FUNCTION "receipt_matches_payment"() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "booking_payment" p
    WHERE p."id" = NEW."payment_id" AND p."organization_id" = NEW."organization_id"
      AND p."booking_id" = NEW."booking_id" AND p."amount_minor" = NEW."amount_minor"
      AND p."status" = 'CONFIRMED'
  ) THEN
    RAISE EXCEPTION 'a receipt is for a confirmed payment, of its booking, for its amount';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "receipt_for_its_payment"
  BEFORE INSERT ON "receipt"
  FOR EACH ROW EXECUTE FUNCTION "receipt_matches_payment"();

CREATE FUNCTION "receipt_is_append_only"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."voided_at" IS NULL AND NEW."voided_at" IS NOT NULL
    AND (to_jsonb(NEW) - 'voided_at' - 'void_reason') = (to_jsonb(OLD) - 'voided_at' - 'void_reason')
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'a receipt is append-only: it can only be voided, once';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "receipt_no_changes"
  BEFORE UPDATE OR DELETE ON "receipt"
  FOR EACH ROW EXECUTE FUNCTION "receipt_is_append_only"();
