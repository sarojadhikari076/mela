import { NEPAL_TIME_ZONE } from '@mela/i18n';
import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { PlanReminders } from './plan-reminders.js';

export const PLAN_REMINDERS_QUEUE = 'occasion-plan-reminders';

const PLAN_REMINDERS_SCHEDULER_ID = 'occasion-plan-reminders';

/**
 * Pushes each function's members their week at 08:00 in Nepal (decision 1116), an hour after a
 * venue's team hears its day. A rerun pushes nobody twice: each is written once a member a day.
 */
@Processor(PLAN_REMINDERS_QUEUE)
export class PlanRemindersProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(PLAN_REMINDERS_QUEUE) private readonly queue: Queue,
    private readonly reminders: PlanReminders,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      PLAN_REMINDERS_SCHEDULER_ID,
      { pattern: '0 0 8 * * *', tz: NEPAL_TIME_ZONE },
      {
        name: 'remind',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.reminders.writeDue();
  }
}
