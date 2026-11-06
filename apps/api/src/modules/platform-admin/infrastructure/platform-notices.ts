import type { Prisma } from '@ticketpulse/db';
import { z } from 'zod';

import { writeOutboxEvent } from '#core/outbox/outbox.js';

/**
 * Doc 18's Phase 7, item 6: the four platform actions that change what somebody can do and told
 * them nothing. Until now an organiser found out by signing in and reading a banner, and a person
 * whose account was disabled found out by being unable to sign in at all.
 *
 * **Every one of these emails names somewhere to appeal to**, which is the whole reason this was
 * blocked on the owner: an email saying "your account has been disabled" and nothing else is
 * worse than silence. So the handler sends nothing at all unless `SUPPORT_EMAIL` is set, and
 * `platform-notices.handler.ts` says so where it checks.
 *
 * Written in the same transaction as the action and its platform log entry, so an email can never
 * claim something that did not happen.
 */
export const PLATFORM_NOTICE_TOPIC = 'platform.notice';

const base = { reason: z.string(), actionedAt: z.iso.datetime() };

export const platformNoticeSchema = z.discriminatedUnion('kind', [
  z.object({
    ...base,
    kind: z.literal('ORGANIZATION_SUSPENDED'),
    organizationId: z.uuid(),
    organizationName: z.string(),
  }),
  z.object({
    ...base,
    kind: z.literal('EVENT_TAKEN_DOWN'),
    organizationId: z.uuid(),
    organizationName: z.string(),
    eventId: z.uuid(),
    eventName: z.string(),
  }),
  z.object({
    ...base,
    kind: z.literal('ACCOUNT_DISABLED'),
    userId: z.uuid(),
  }),
  z.object({
    ...base,
    kind: z.literal('TWO_FACTOR_RESET'),
    userId: z.uuid(),
  }),
]);

export type PlatformNotice = z.infer<typeof platformNoticeSchema>;

export function writePlatformNotice(
  transaction: Prisma.TransactionClient,
  notice: PlatformNotice,
): Promise<void> {
  return writeOutboxEvent(transaction, PLATFORM_NOTICE_TOPIC, notice);
}
