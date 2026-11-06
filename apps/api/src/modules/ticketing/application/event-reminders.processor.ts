import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { EventReminders } from './event-reminders.service.js';

export const EVENT_REMINDERS_QUEUE = 'event-reminders';

const EVENT_REMINDERS_SCHEDULER_ID = 'event-reminders';
const EVENT_REMINDERS_INTERVAL_MS = 15 * 60_000;

@Processor(EVENT_REMINDERS_QUEUE)
export class EventRemindersProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(EVENT_REMINDERS_QUEUE) private readonly queue: Queue,
    private readonly reminders: EventReminders,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      EVENT_REMINDERS_SCHEDULER_ID,
      { every: EVENT_REMINDERS_INTERVAL_MS },
      {
        name: 'remind',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.reminders.sendDue();
  }
}
