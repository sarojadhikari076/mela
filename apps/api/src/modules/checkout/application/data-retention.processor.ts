import { InjectQueue, Processor } from '@nestjs/bullmq';
import { Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { OutboxRetention } from '#core/outbox/outbox-retention.service.js';
import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';
import { Clock } from '#core/time/clock.js';

import { OrdersRepository } from '../../orders/index.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

export const DATA_RETENTION_QUEUE = 'data-retention';

const SCHEDULER_ID = 'data-retention';
const DAY_MS = 24 * 60 * 60 * 1_000;
/** Doc 09. The figure is waiting on the solicitor (doc 16). */
const SENSITIVE_ANSWER_DAYS = 30;
/** Long enough that a payment left open in a forgotten tab still finds its checkout. */
const CLOSED_CHECKOUT_DAYS = 30;
/**
 * Long enough to explain last week's incident from the events themselves, and short enough that
 * the personal data in a payload doesn't outlive its purpose. See doc 09.
 */
const PUBLISHED_OUTBOX_DAYS = 7;
/** A provider replays within days. A worked event is only its idempotency record after that. */
const FINISHED_WEBHOOK_DAYS = 90;

/**
 * Nothing personal outlives its purpose: health-related answers, including on a checkout nobody
 * finished, and the payloads of events that have already been published.
 */
@Processor(DATA_RETENTION_QUEUE)
export class DataRetentionProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(DataRetentionProcessor.name);

  constructor(
    @InjectQueue(DATA_RETENTION_QUEUE) private readonly queue: Queue,
    private readonly orders: OrdersRepository,
    private readonly checkouts: CheckoutsRepository,
    private readonly outbox: OutboxRetention,
    private readonly clock: Clock,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: DAY_MS },
      { name: 'purge', opts: { attempts: 3, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    const now = this.clock.now().getTime();
    const answers = await this.orders.deleteSensitiveAnswers(
      new Date(now - SENSITIVE_ANSWER_DAYS * DAY_MS),
    );
    const checkouts = await this.checkouts.deleteClosed(
      new Date(now - CLOSED_CHECKOUT_DAYS * DAY_MS),
    );
    const outboxEvents = await this.outbox.deletePublishedBefore(
      new Date(now - PUBLISHED_OUTBOX_DAYS * DAY_MS),
    );

    const webhookEvents = await this.outbox.deleteFinishedWebhookEventsBefore(
      new Date(now - FINISHED_WEBHOOK_DAYS * DAY_MS),
    );

    this.logger.log(
      { answers, checkouts, outboxEvents, webhookEvents },
      'Removed data past its retention period',
    );
  }
}
