import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '#core/queue/reporting-worker-host.js';

import { BookingHolds } from './booking-holds.service.js';

export const LAPSE_HOLDS_QUEUE = 'lapse-booking-holds';

const LAPSE_HOLDS_SCHEDULER_ID = 'lapse-booking-holds';
/** Holds last days, so a minute late is nothing; the hold path frees a lapsed one it meets anyway. */
const LAPSE_HOLDS_INTERVAL_MS = 60_000;

/**
 * Lapses tentative holds past their time and completes bookings whose function is over (decision
 * 694). A job rather than lazy expiry alone, because a family on the waitlist has to hear when a
 * hold lapses, and nobody looking at the calendar is what would make that happen.
 */
@Processor(LAPSE_HOLDS_QUEUE)
export class LapseHoldsProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(LAPSE_HOLDS_QUEUE) private readonly queue: Queue,
    private readonly holds: BookingHolds,
  ) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      LAPSE_HOLDS_SCHEDULER_ID,
      { every: LAPSE_HOLDS_INTERVAL_MS },
      {
        name: 'sweep',
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } },
      },
    );
  }

  async process(): Promise<void> {
    await this.holds.lapseDue();
    await this.holds.completeDue();
  }
}
