import type { Prisma } from '@ticketpulse/db';

import { writeOutboxEvent } from '#core/outbox/outbox.js';

/** The worker emails the invitee their link, on a new invitation and on a resent one. */
export const INVITATION_SENT_TOPIC = 'invitation.sent';

/**
 * Written in the transaction that made or renewed the invitation, so a crash can't leave an
 * invitation with no link in anyone's inbox.
 */
export function writeInvitationSent(
  transaction: Prisma.TransactionClient,
  invitationId: string,
): Promise<void> {
  return writeOutboxEvent(transaction, INVITATION_SENT_TOPIC, { invitationId });
}
