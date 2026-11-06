import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { HoldsService } from './holds.service.js';

export const EXPIRE_HOLDS_QUEUE = 'expire-holds';

const EXPIRE_HOLDS_SCHEDULER_ID = 'expire-holds';
const EXPIRE_HOLDS_INTERVAL_MS = 30_000;

@Processor(EXPIRE_HOLDS_QUEUE)
export class ExpireHoldsProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(EXPIRE_HOLDS_QUEUE) private readonly queue: Queue,
    private readonly holds: HoldsService,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      EXPIRE_HOLDS_SCHEDULER_ID,
      { every: EXPIRE_HOLDS_INTERVAL_MS },
      { name: 'sweep', opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    await this.holds.expireDue();
  }
}
