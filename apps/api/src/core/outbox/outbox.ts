import { createHash } from 'node:crypto';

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

/**
 * A UUID that is always the same for one key: a SHA-256 of it, shaped as a version 8 (custom)
 * UUID, so an event named by what it is about can be written only once.
 */
export function keyedUuid(key: string): string {
  const hex = createHash('sha256').update(key).digest('hex');
  const variant = ((Number.parseInt(hex.charAt(16), 16) & 0x3) | 0x8).toString(16);

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/**
 * The same, written at most once for a key (decision 1016). A consumer the worker retries runs
 * again with every other consumer of its event (decision 810), and writes this again under the
 * same key, which the database drops: published rows are kept for days, longer than any retry.
 */
export async function writeOutboxEventOnceIn(
  transaction: RawTransaction,
  key: string,
  topic: string,
  payload: Prisma.InputJsonObject,
): Promise<void> {
  await transaction.$executeRaw`
    INSERT INTO outbox_event (id, topic, payload)
    VALUES (${keyedUuid(key)}::uuid, ${topic}, ${JSON.stringify(payload)}::jsonb)
    ON CONFLICT (id) DO NOTHING`;
}
