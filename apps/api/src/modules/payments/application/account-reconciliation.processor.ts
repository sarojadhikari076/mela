import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { AccountReconciliation } from './account-reconciliation.service.js';

export const ACCOUNT_RECONCILIATION_QUEUE = 'account-reconciliation';

const SCHEDULER_ID = 'account-reconciliation';
const INTERVAL_MS = 60 * 60_000;

@Processor(ACCOUNT_RECONCILIATION_QUEUE)
export class AccountReconciliationProcessor
  extends ReportingWorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    @InjectQueue(ACCOUNT_RECONCILIATION_QUEUE) private readonly queue: Queue,
    private readonly reconciliation: AccountReconciliation,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: INTERVAL_MS },
      {
        name: 'reconcile',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.reconciliation.run();
  }
}
