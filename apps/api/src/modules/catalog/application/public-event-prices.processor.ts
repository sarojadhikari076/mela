import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { PublicEventPrices } from './public-event-prices.js';

export const PUBLIC_EVENT_PRICES_QUEUE = 'public-event-prices';

const SCHEDULER_ID = 'public-event-prices';
const INTERVAL_MS = 60_000;

/** Every minute, the card prices of listed events (decision 523). */
@Processor(PUBLIC_EVENT_PRICES_QUEUE)
export class PublicEventPricesProcessor
  extends ReportingWorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    @InjectQueue(PUBLIC_EVENT_PRICES_QUEUE) private readonly queue: Queue,
    private readonly prices: PublicEventPrices,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: INTERVAL_MS },
      { name: 'price', opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    await this.prices.refreshDue();
  }
}
