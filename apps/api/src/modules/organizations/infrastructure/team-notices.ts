import {
  BANK_PAYOUT_STATUSES,
  ISSUE_KINDS,
  ORGANIZER_CHECK_DECISIONS,
  organizationRoleSchema,
  PAYOUT_STATUSES,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { z } from 'zod';

import { writeOutboxEvent } from '#core/outbox/outbox.js';

/** Something the people running an organisation should hear about, by email. */
export const TEAM_NOTICE_TOPIC = 'team.notice';
export const MEMBER_ROLE_CHANGED_TOPIC = 'member.role_changed';
export const MEMBER_REMOVED_TOPIC = 'member.removed';

/**
 * Other modules describe what happened, and this module decides who on the team hears it, because
 * only it knows the roles. Names are copied in, so the email still reads right if they change.
 */
export const teamNoticeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('PUBLISH_FAILED'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventName: z.string(),
    scheduledFor: z.iso.datetime(),
    timezone: z.string(),
    missing: z.array(z.string()),
  }),
  z.object({
    kind: z.literal('URGENT_ISSUE'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventName: z.string(),
    issueId: z.uuid(),
    reference: z.string(),
    /** What it's about, by name, so each reader's email says it in their language (442). */
    issueKind: z.enum(ISSUE_KINDS).optional(),
    /** The same in English, which notices queued before 442 carry alone. */
    kindLabel: z.string(),
    summary: z.string(),
    location: z.string(),
  }),
  z.object({
    kind: z.literal('REFUNDS_OWED'),
    organizationId: z.uuid(),
    eventId: z.uuid(),
    eventSlug: z.string(),
    eventName: z.string(),
    orders: z.number().int().positive(),
    amountMinor: z.number().int().positive(),
    currency: z.enum(SUPPORTED_CURRENCIES),
  }),
  z.object({
    kind: z.literal('PAYOUT_CHECK_DECIDED'),
    organizationId: z.uuid(),
    decision: z.enum(ORGANIZER_CHECK_DECISIONS),
    note: z.string(),
  }),
  z.object({
    kind: z.literal('PAYOUT_UPDATED'),
    organizationId: z.uuid(),
    status: z.enum(BANK_PAYOUT_STATUSES),
    amountMinor: z.number().int().positive(),
    currency: z.enum(SUPPORTED_CURRENCIES),
    /** The bank's reference once paid, or why it failed or was cancelled. */
    detail: z.string(),
  }),
  z.object({
    kind: z.literal('PAYOUTS_CHANGED'),
    organizationId: z.uuid(),
    before: z.enum(PAYOUT_STATUSES),
    after: z.enum(PAYOUT_STATUSES),
  }),
]);

export type TeamNotice = z.infer<typeof teamNoticeSchema>;

export function writeTeamNotice(
  transaction: Prisma.TransactionClient,
  notice: TeamNotice,
): Promise<void> {
  return writeOutboxEvent(transaction, TEAM_NOTICE_TOPIC, notice);
}

export const memberRoleChangedSchema = z.object({
  organizationId: z.uuid(),
  userId: z.uuid(),
  before: organizationRoleSchema,
  after: organizationRoleSchema,
  actorName: z.string(),
});

export const memberRemovedSchema = z.object({
  organizationId: z.uuid(),
  userId: z.uuid(),
  actorName: z.string(),
});

export type MemberRoleChanged = z.infer<typeof memberRoleChangedSchema>;
export type MemberRemoved = z.infer<typeof memberRemovedSchema>;

/** Both go in the transaction that moved the member, so the email can't claim what didn't happen. */
export function writeMemberRoleChanged(
  transaction: Prisma.TransactionClient,
  notice: MemberRoleChanged,
): Promise<void> {
  return writeOutboxEvent(transaction, MEMBER_ROLE_CHANGED_TOPIC, notice);
}

export function writeMemberRemoved(
  transaction: Prisma.TransactionClient,
  notice: MemberRemoved,
): Promise<void> {
  return writeOutboxEvent(transaction, MEMBER_REMOVED_TOPIC, notice);
}
