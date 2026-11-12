import type { Prisma } from '@mela/db';

/**
 * Records, on the event itself, that the team was told this cancelled event owes refunds (decision
 * 566), and says whether this call was the one that did. Run inside the caller's transaction, like
 * `writeTeamNotice`: only the first caller in the event's life gets `true`, so a notice is written
 * once however often the cancellation is delivered, and long after the outbox has been emptied.
 *
 * It is here, not in `refunds`, because `event` is this module's table.
 */
export async function markRefundsOwedNotified(
  transaction: Prisma.TransactionClient,
  eventId: string,
): Promise<boolean> {
  const changed = await transaction.$executeRaw`
    UPDATE event SET refunds_owed_notified_at = now()
    WHERE id = ${eventId}::uuid AND refunds_owed_notified_at IS NULL`;

  return changed > 0;
}
