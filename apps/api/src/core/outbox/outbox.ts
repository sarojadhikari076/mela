import type { Prisma } from '@mela/db';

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

/** Anything that can run a statement in the caller's transaction, the tenant client's included. */
type RawTransaction = Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * The same, for a tenant client's transaction, which reaches no table it doesn't scope by
 * organisation, the outbox among them. One statement, so the event and the change still commit
 * together.
 */
export async function writeOutboxEventIn(
  transaction: RawTransaction,
  topic: string,
  payload: Prisma.InputJsonObject,
): Promise<void> {
  await transaction.$executeRaw`
    INSERT INTO outbox_event (id, topic, payload)
    VALUES (gen_random_uuid(), ${topic}, ${JSON.stringify(payload)}::jsonb)`;
}
