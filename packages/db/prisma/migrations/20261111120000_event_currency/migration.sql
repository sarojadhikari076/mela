-- An event sells in one currency (doc 14, decision 430). Everything that carries money on an event
-- carries the event's own currency, and a composite foreign key on (event_id, currency) is what
-- holds it: a ticket, choice, promo code, checkout, order or refund in another currency cannot be
-- written, so any sum over one event's money is a sum of one currency.
--
-- The keys are NO ACTION rather than RESTRICT so that a draft event deleted with its tickets is
-- checked after the cascade has removed them. An event's currency cannot change once anything
-- refers to it, because the keys do not cascade an update either.

ALTER TABLE "event" ADD COLUMN "currency" CHAR(3);

UPDATE "event" e
SET "currency" = coalesce(
  (SELECT t."currency" FROM "ticket_type" t WHERE t."event_id" = e."id" LIMIT 1),
  (SELECT o."currency" FROM "order" o WHERE o."event_id" = e."id" LIMIT 1),
  'GBP'
);

ALTER TABLE "event"
  ALTER COLUMN "currency" SET NOT NULL,
  ADD CONSTRAINT "event_currency_code" CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE UNIQUE INDEX "event_id_currency_key" ON "event"("id", "currency");

ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "option_choice" ADD CONSTRAINT "option_choice_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "promo_code" ADD CONSTRAINT "promo_code_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "checkout" ADD CONSTRAINT "checkout_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "order" ADD CONSTRAINT "order_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "refund" ADD CONSTRAINT "refund_event_id_currency_fkey" FOREIGN KEY ("event_id", "currency") REFERENCES "event"("id", "currency") ON DELETE NO ACTION ON UPDATE NO ACTION;
