import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

import { PrismaService } from '../database/prisma.service.js';
import { drain, TimeBudget } from '../queue/batches.js';
import { Clock } from '../time/clock.js';

import { DOMAIN_EVENTS_QUEUE, OUTBOX_BATCH_SIZE } from './outbox.constants.js';

const RETRY_ATTEMPTS = 5;
const RETRY_DELAY_MS = 5_000;
/** Inside the relay's 5-second interval. */
const RELAY_BUDGET_MS = 4_000;

type PendingEvent = { id: string; topic: string; payload: unknown };

/** Moves committed events onto the queue. A worker runs this on a schedule. */
@Injectable()
export class OutboxRelay {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @InjectQueue(DOMAIN_EVENTS_QUEUE) private readonly queue: Queue,
  ) {}

  /** Batch after batch, so a burst such as an on-sale's ticket emails isn't queued 100 a tick. */
  publishPending(): Promise<number> {
    return drain(() => this.publishBatch(), {
      batchSize: OUTBOX_BATCH_SIZE,
      budget: new TimeBudget(RELAY_BUDGET_MS),
    });
  }

  /**
   * `SKIP LOCKED` lets relays run side by side without taking the same rows. A crash after the
   * queue write republishes the event, but the event id is the job id, so no second job appears.
   */
  private async publishBatch(): Promise<number> {
    return this.prisma.$transaction(async (transaction) => {
      const events = await transaction.$queryRaw<PendingEvent[]>`
        SELECT id, topic, payload
        FROM outbox_event
        WHERE published_at IS NULL
        ORDER BY created_at
        LIMIT ${OUTBOX_BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      `;

      if (events.length === 0) {
        return 0;
      }

      await this.queue.addBulk(
        events.map(({ id, topic, payload }) => ({
          name: topic,
          data: { topic, payload },
          opts: {
            jobId: id,
            attempts: RETRY_ATTEMPTS,
            backoff: { type: 'exponential', delay: RETRY_DELAY_MS },
          },
        })),
      );

      await transaction.outboxEvent.updateMany({
        where: { id: { in: events.map(({ id }) => id) } },
        data: { publishedAt: this.clock.now() },
      });

      return events.length;
    });
  }
}
