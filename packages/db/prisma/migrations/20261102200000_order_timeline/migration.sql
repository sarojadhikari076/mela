-- CreateTable
CREATE TABLE "order_event" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "actor_name" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "order_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_event_order_id_occurred_at_idx" ON "order_event"("order_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "order_event_organization_id_idx" ON "order_event"("organization_id");

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- What can be pieced together for orders that already exist. Earlier resends left only their last
-- email time, so those orders show one email. Actions come from the audit log, which names who.
--
-- These ids come from gen_random_uuid(), built in since PostgreSQL 13, and not from uuidv7(), which
-- needs PostgreSQL 18. Neon's version is still open (doc 16), and a migration chain that only
-- replays on 18 would stop here on a first deploy. New rows get a v7 id from Prisma's
-- `@default(uuid(7))`, and a timeline is ordered by occurred_at, so the id is only an identity.
INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), organization_id, id, 'ORDER_PLACED', first_name || ' ' || last_name,
       jsonb_strip_nulls(jsonb_build_object('totalMinor', total_minor::text, 'promoCode', promo_code)),
       paid_at
FROM "order";

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), organization_id, order_id, 'TICKETS_ISSUED', 'TicketPulse',
       jsonb_build_object('count', count(*)::text), min(created_at)
FROM "ticket"
GROUP BY organization_id, order_id;

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), organization_id, id, 'TICKETS_EMAILED', 'TicketPulse',
       jsonb_build_object('to', email), email_sent_at
FROM "order"
WHERE email_sent_at IS NOT NULL;

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), organization_id, id, 'CANCELLATION_EMAILED', 'TicketPulse',
       jsonb_build_object('to', email), cancel_email_sent_at
FROM "order"
WHERE cancel_email_sent_at IS NOT NULL;

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), organization_id, order_id, 'REFUND_REQUESTED', actor_name,
       jsonb_build_object('amountMinor', amount_minor::text, 'kind', kind::text, 'reason', reason::text),
       created_at
FROM "refund";

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), refund.organization_id, refund.order_id,
       CASE refund.status WHEN 'SUCCEEDED' THEN 'REFUND_SUCCEEDED' ELSE 'REFUND_FAILED' END,
       'TicketPulse',
       CASE refund.status
         WHEN 'SUCCEEDED' THEN jsonb_build_object('amountMinor', refund.amount_minor::text, 'status', "order".status::text)
         ELSE jsonb_build_object('amountMinor', refund.amount_minor::text, 'reason', coalesce(refund.failure_reason, ''))
       END,
       refund.finished_at
FROM "refund"
JOIN "order" ON "order".id = refund.order_id
WHERE refund.finished_at IS NOT NULL;

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), refund.organization_id, refund.order_id, 'REFUND_EMAILED', 'TicketPulse',
       jsonb_build_object('to', "order".email, 'amountMinor', refund.amount_minor::text),
       refund.notice_sent_at
FROM "refund"
JOIN "order" ON "order".id = refund.order_id
WHERE refund.notice_sent_at IS NOT NULL;

INSERT INTO "order_event" ("id", "organization_id", "order_id", "type", "actor_name", "data", "occurred_at")
SELECT gen_random_uuid(), audit.organization_id, "order".id,
       CASE audit.action
         WHEN 'ORDER_CANCELLED' THEN 'ORDER_CANCELLED'
         WHEN 'ORDER_BUYER_CHANGED' THEN 'BUYER_CHANGED'
         WHEN 'ORDER_EMAIL_RESENT' THEN 'TICKETS_RESEND_REQUESTED'
         ELSE 'TICKETS_DOWNLOADED'
       END,
       audit.actor_name, coalesce(audit.after, '{}'), audit.created_at
FROM "audit_log" audit
JOIN "order" ON "order".id::text = audit.target_id
WHERE audit.action IN ('ORDER_CANCELLED', 'ORDER_BUYER_CHANGED', 'ORDER_EMAIL_RESENT', 'ORDER_TICKETS_DOWNLOADED');
