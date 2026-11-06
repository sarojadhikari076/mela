import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

/** Enough rows to clear a busy day without holding one long transaction. */
const BATCH_SIZE = 5_000;
/** A guard, so a backlog is worked through over several days rather than in one job. */
const MAX_BATCHES = 20;

/**
 * Published events are a debugging record, not a store. Their payloads carry personal data: a
 * buyer's address on `ticket_lookup.requested`, and the ciphertext of a reset token that stops
 * being valid after 30 minutes. Keeping them for good is what doc 09 forbids, so they age out.
 *
 * Unpublished rows are never touched, however old: one is work the relay still owes.
 */
@Injectable()
export class OutboxRetention {
  constructor(private readonly prisma: PrismaService) {}

  async deletePublishedBefore(before: Date): Promise<number> {
    let deleted = 0;

    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const { count } = await this.prisma.outboxEvent.deleteMany({
        where: { id: { in: await this.idsToDelete(before) } },
      });

      deleted += count;

      if (count < BATCH_SIZE) {
        break;
      }
    }

    return deleted;
  }

  /** Chosen by id, so each delete names its rows rather than rescanning the table. */
  private async idsToDelete(before: Date): Promise<string[]> {
    const rows = await this.prisma.outboxEvent.findMany({
      where: { publishedAt: { not: null, lt: before } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: BATCH_SIZE,
    });

    return rows.map(({ id }) => id);
  }
}
