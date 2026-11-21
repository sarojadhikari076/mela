import { NEPAL_TIME_ZONE } from '@mela/i18n';
import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { MorningPushes } from './morning-pushes.service.js';

export const MORNING_PUSHES_QUEUE = 'booking-morning-pushes';

const MORNING_PUSHES_SCHEDULER_ID = 'booking-morning-pushes';

/** Pushes each venue's team its day at 07:00 in Nepal (decision 1001). Once: a rerun would push twice. */
@Processor(MORNING_PUSHES_QUEUE)
export class MorningPushesProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(MORNING_PUSHES_QUEUE) private readonly queue: Queue,
    private readonly mornings: MorningPushes,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      MORNING_PUSHES_SCHEDULER_ID,
      { pattern: '0 0 7 * * *', tz: NEPAL_TIME_ZONE },
      {
        name: 'morning',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.mornings.send();
  }
}
