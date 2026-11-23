import { ISSUE_KINDS } from '@mela/contracts';
import { z } from 'zod';

import { writeOutboxEventIn, writeOutboxEventOnceIn } from '#core/outbox/outbox.js';

/** Something the people running a venue should hear about on their phones (decision 1001). */
export const STAFF_PUSH_TOPIC = 'staff.push';

/**
 * Other modules say what happened, and this one decides who on the team is pushed it, because only
 * it knows the roles, as with team emails (decision 255). A name is copied in, so the push reads
 * right even if it changes before the worker sends it. No amount, code or number is ever here.
 */
export const staffPushSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('NEW_ENQUIRY'),
    organizationId: z.uuid(),
    bookingId: z.uuid(),
    familyName: z.string(),
    /** Whoever logged it, who needs no push about their own enquiry. */
    exceptUserId: z.uuid().nullable(),
  }),
  z.object({
    kind: z.literal('MORNING_FUNCTIONS'),
    organizationId: z.uuid(),
    count: z.number().int().positive(),
  }),
  z.object({
    kind: z.literal('PAYMENT_DUE'),
    organizationId: z.uuid(),
    count: z.number().int().positive(),
  }),
  // An organiser's (decision 1016): each about one event, so only its own people hear it.
  z.object({
    kind: z.literal('FIRST_SALE'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventName: z.string(),
  }),
  z.object({
    kind: z.literal('SOLD_OUT'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventName: z.string(),
    ticketName: z.string(),
  }),
  z.object({
    kind: z.literal('NEW_ISSUE'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventName: z.string(),
    issueId: z.uuid(),
    issueKind: z.enum(ISSUE_KINDS),
  }),
]);

export type StaffPush = z.infer<typeof staffPushSchema>;

/** In the caller's transaction, a tenant's included, so a change that rolls back pushes nobody. */
export function writeStaffPush(
  transaction: Parameters<typeof writeOutboxEventIn>[0],
  push: StaffPush,
): Promise<void> {
  return writeOutboxEventIn(transaction, STAFF_PUSH_TOPIC, push);
}

/**
 * The same, at most once for a key, for a push a retried consumer could write twice (decision
 * 1015), such as an event's first sale, whose paid order every retry of its consumers sees again.
 */
export function writeStaffPushOnce(
  transaction: Parameters<typeof writeOutboxEventOnceIn>[0],
  key: string,
  push: StaffPush,
): Promise<void> {
  return writeOutboxEventOnceIn(transaction, key, STAFF_PUSH_TOPIC, push);
}
