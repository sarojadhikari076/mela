import { z } from 'zod';

import { writeOutboxEventIn } from '#core/outbox/outbox.js';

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
]);

export type StaffPush = z.infer<typeof staffPushSchema>;

/** In the caller's transaction, a tenant's included, so a change that rolls back pushes nobody. */
export function writeStaffPush(
  transaction: Parameters<typeof writeOutboxEventIn>[0],
  push: StaffPush,
): Promise<void> {
  return writeOutboxEventIn(transaction, STAFF_PUSH_TOPIC, push);
}
