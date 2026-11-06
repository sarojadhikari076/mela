import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { RefundSettlement } from './refund-settlement.service.js';

export const REFUND_SWEEP_QUEUE = 'refund-sweep';

const SCHEDULER_ID = 'refund-sweep';
const INTERVAL_MS = 60_000;

@Processor(REFUND_SWEEP_QUEUE)
export class RefundSweepProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(REFUND_SWEEP_QUEUE) private readonly queue: Queue,
    private readonly settlement: RefundSettlement,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: INTERVAL_MS },
      { name: 'sweep', opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    await this.settlement.sweep();
  }
}
