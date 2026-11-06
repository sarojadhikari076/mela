import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '../queue/reporting-worker-host.js';

import { OutboxRelay } from './outbox-relay.service.js';
import {
  OUTBOX_RELAY_INTERVAL_MS,
  OUTBOX_RELAY_QUEUE,
  OUTBOX_RELAY_SCHEDULER_ID,
} from './outbox.constants.js';

@Processor(OUTBOX_RELAY_QUEUE)
export class OutboxRelayProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(OUTBOX_RELAY_QUEUE) private readonly queue: Queue,
    private readonly relay: OutboxRelay,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      OUTBOX_RELAY_SCHEDULER_ID,
      { every: OUTBOX_RELAY_INTERVAL_MS },
      { name: 'relay', opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    await this.relay.publishPending();
  }
}
