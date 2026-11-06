import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { MediaSweep } from './media-sweep.service.js';

export const MEDIA_SWEEP_QUEUE = 'media-sweep';

const SCHEDULER_ID = 'media-sweep';
const DAY_MS = 24 * 60 * 60 * 1_000;

@Processor(MEDIA_SWEEP_QUEUE)
export class MediaSweepProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(MEDIA_SWEEP_QUEUE) private readonly queue: Queue,
    private readonly sweep: MediaSweep,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SCHEDULER_ID,
      { every: DAY_MS },
      { name: 'sweep', opts: { attempts: 3, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    await this.sweep.run();
  }
}
