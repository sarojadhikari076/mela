import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { ScheduledPublisher } from './scheduled-publisher.js';

export const PUBLISH_SCHEDULED_QUEUE = 'publish-scheduled-events';

const PUBLISH_SCHEDULED_SCHEDULER_ID = 'publish-scheduled-events';
const PUBLISH_SCHEDULED_INTERVAL_MS = 60_000;

@Processor(PUBLISH_SCHEDULED_QUEUE)
export class PublishScheduledEventsProcessor
  extends ReportingWorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    @InjectQueue(PUBLISH_SCHEDULED_QUEUE) private readonly queue: Queue,
    private readonly publisher: ScheduledPublisher,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      PUBLISH_SCHEDULED_SCHEDULER_ID,
      { every: PUBLISH_SCHEDULED_INTERVAL_MS },
      {
        name: 'publish',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.publisher.publishDue();
  }
}
