import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { RefundRunsService } from './refund-runs.service.js';

export const REFUND_RUNS_QUEUE = 'refund-runs';

const SCHEDULER_ID = 'refund-runs';
const INTERVAL_MS = 5_000;

@Processor(REFUND_RUNS_QUEUE)
export class RefundRunsProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(REFUND_RUNS_QUEUE) private readonly queue: Queue,
    private readonly runs: RefundRunsService,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: INTERVAL_MS },
      {
        name: 'advance',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.runs.advance();
  }
}
