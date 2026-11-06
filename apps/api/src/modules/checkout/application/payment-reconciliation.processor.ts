import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { PaymentReconciliation } from './payment-reconciliation.service.js';

export const PAYMENT_RECONCILIATION_QUEUE = 'payment-reconciliation';

const SCHEDULER_ID = 'payment-reconciliation';
/** Doc 14, decision 244: more often than doc 07's hourly, so a buyer waits minutes, not an hour. */
const INTERVAL_MS = 10 * 60_000;

@Processor(PAYMENT_RECONCILIATION_QUEUE)
export class PaymentReconciliationProcessor
  extends ReportingWorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    @InjectQueue(PAYMENT_RECONCILIATION_QUEUE) private readonly queue: Queue,
    private readonly reconciliation: PaymentReconciliation,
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
