import type { Prisma } from '@ticketpulse/db';

/**
 * Records that something happened, in the caller's transaction. A crash can't then leave the
 * change saved with its event lost. See docs/05-system-architecture.md.
 */
export async function writeOutboxEvent(
  transaction: Prisma.TransactionClient,
  topic: string,
  payload: Prisma.InputJsonObject,
): Promise<void> {
  await transaction.outboxEvent.create({ data: { topic, payload } });
}
