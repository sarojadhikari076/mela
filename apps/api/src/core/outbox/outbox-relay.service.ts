import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

import { PrismaService } from '../database/prisma.service.js';
import { drain, TimeBudget } from '../queue/batches.js';
import { Clock } from '../time/clock.js';

import { DOMAIN_EVENTS_QUEUE, OUTBOX_BATCH_SIZE } from './outbox.constants.js';

/**
 * Ten attempts doubling from five seconds is about 43 minutes. A paid order's tickets are issued
 * by one of these jobs, so it has to outlast a database or mail outage of more than a minute,
 * which five attempts (75 seconds) did not.
 */
const RETRY_ATTEMPTS = 10;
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
   * Reads a batch, queues it, then marks it published: three steps with no transaction held across
   * the Redis call (decision 563), which with PgBouncer in transaction mode used to pin a server
   * connection for the whole round trip. Nothing is lost if it stops between steps: the rows are
   * still unpublished and go again, and the event id is the job id, so queueing one twice adds no
   * second job. Two relays that read the same rows are the same case.
   */
  private async publishBatch(): Promise<number> {
    const events = await this.prisma.$queryRaw<PendingEvent[]>`
      SELECT id, topic, payload
      FROM outbox_event
      WHERE published_at IS NULL
      ORDER BY created_at
      LIMIT ${OUTBOX_BATCH_SIZE}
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

    await this.prisma.outboxEvent.updateMany({
      where: { id: { in: events.map(({ id }) => id) }, publishedAt: null },
      data: { publishedAt: this.clock.now() },
    });

    return events.length;
  }
}
