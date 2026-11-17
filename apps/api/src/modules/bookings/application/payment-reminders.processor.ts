import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { PaymentReminders } from './payment-reminders.service.js';

export const PAYMENT_REMINDERS_QUEUE = 'booking-payment-reminders';

const PAYMENT_REMINDERS_SCHEDULER_ID = 'booking-payment-reminders';
/** Hourly: a reminder is a day's notice, and each one's key makes a rerun send nothing new. */
const PAYMENT_REMINDERS_INTERVAL_MS = 3_600_000;

/** Texts families what falls due on their bookings (decision 726). */
@Processor(PAYMENT_REMINDERS_QUEUE)
export class PaymentRemindersProcessor
  extends ReportingWorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    @InjectQueue(PAYMENT_REMINDERS_QUEUE) private readonly queue: Queue,
    private readonly reminders: PaymentReminders,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      PAYMENT_REMINDERS_SCHEDULER_ID,
      { every: PAYMENT_REMINDERS_INTERVAL_MS },
      {
        name: 'sweep',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.reminders.sendDue();
  }
}
