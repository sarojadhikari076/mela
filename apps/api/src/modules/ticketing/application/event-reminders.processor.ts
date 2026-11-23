import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { EventReminders } from './event-reminders.service.js';
import { EventTomorrowPushes } from './event-tomorrow-pushes.js';

export const EVENT_REMINDERS_QUEUE = 'event-reminders';

const EVENT_REMINDERS_SCHEDULER_ID = 'event-reminders';
const EVENT_REMINDERS_INTERVAL_MS = 15 * 60_000;

@Processor(EVENT_REMINDERS_QUEUE)
export class EventRemindersProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(EVENT_REMINDERS_QUEUE) private readonly queue: Queue,
    private readonly reminders: EventReminders,
    private readonly tomorrow: EventTomorrowPushes,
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

  /** The reminder emails and Mela's pushes for the day before (1050), each whatever the other did. */
  async process(): Promise<void> {
    const [emails, pushes] = await Promise.allSettled([
      this.reminders.sendDue(),
      this.tomorrow.writeDue(),
    ]);

    for (const result of [emails, pushes]) {
      if (result.status === 'rejected') {
        throw result.reason;
      }
    }
  }
}
