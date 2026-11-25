import { z } from 'zod';

import { writeOutboxEventIn, writeOutboxEventOnceIn } from '#core/outbox/outbox.js';

/**
 * Something a buyer or a family should hear about in Mela (doc 23's Push, decision 1050). Here, in
 * the module every other one may import, so the modules where things happen say so in their own
 * transactions; `buyers` decides who hears it, as only it knows which accounts reach what.
 */
export const BUYER_PUSH_TOPIC = 'buyer.push';

/**
 * What happened, by id alone: who hears it is worked out when it is sent, from the contacts each
 * account has proved by then, so an erased buyer or a removed contact is pushed nothing. No name,
 * amount, code or number is ever here.
 */
export const buyerPushSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('TICKETS_READY'), orderId: z.uuid() }),
  /** The day before, from the morning in the event's own time zone. */
  z.object({ kind: z.literal('EVENT_TOMORROW'), eventId: z.uuid() }),
  z.object({
    kind: z.literal('EVENT_CHANGED'),
    eventId: z.uuid(),
    change: z.enum(['MOVED', 'CANCELLED']),
  }),
  /** To the host: a household answered its invitation. */
  z.object({ kind: z.literal('HOUSEHOLD_ANSWERED'), bookingId: z.uuid(), householdId: z.uuid() }),
  /** To the host: a guest's blessing on the page from abroad waits to be let through. */
  z.object({ kind: z.literal('BLESSING_WAITING'), bookingId: z.uuid() }),
  /** To whoever reported it: the team replied (decision 1049). */
  z.object({ kind: z.literal('PROBLEM_REPLY'), issueId: z.uuid() }),
  /** To a member of a function: tasks of theirs come due this week (decision 1116). */
  z.object({ kind: z.literal('PLAN_DUE'), occasionId: z.uuid(), memberId: z.uuid() }),
]);

export type BuyerPush = z.infer<typeof buyerPushSchema>;

/** In the caller's transaction, a tenant's included, so a change that rolls back pushes nobody. */
export function writeBuyerPush(
  transaction: Parameters<typeof writeOutboxEventIn>[0],
  push: BuyerPush,
): Promise<void> {
  return writeOutboxEventIn(transaction, BUYER_PUSH_TOPIC, push);
}

/** The same, at most once for a key, for a push a scheduled run could write again. */
export function writeBuyerPushOnce(
  transaction: Parameters<typeof writeOutboxEventOnceIn>[0],
  key: string,
  push: BuyerPush,
): Promise<void> {
  return writeOutboxEventOnceIn(transaction, key, BUYER_PUSH_TOPIC, push);
}
