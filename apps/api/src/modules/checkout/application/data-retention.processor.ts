import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { Clock } from '../../../core/time/clock.js';
import { OrdersRepository } from '../../orders/index.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

export const DATA_RETENTION_QUEUE = 'data-retention';

const SCHEDULER_ID = 'data-retention';
const DAY_MS = 24 * 60 * 60 * 1_000;
/** Doc 09. The figure is waiting on the solicitor (doc 16). */
const SENSITIVE_ANSWER_DAYS = 30;
/** Long enough that a payment left open in a forgotten tab still finds its checkout. */
const CLOSED_CHECKOUT_DAYS = 30;

/** Health-related answers mustn't outlive their purpose, including on a checkout nobody finished. */
@Processor(DATA_RETENTION_QUEUE)
export class DataRetentionProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(DataRetentionProcessor.name);

  constructor(
    @InjectQueue(DATA_RETENTION_QUEUE) private readonly queue: Queue,
    private readonly orders: OrdersRepository,
    private readonly checkouts: CheckoutsRepository,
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

    this.logger.log({ answers, checkouts }, 'Removed data past its retention period');
  }
}
