import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { DOMAIN_EVENTS_QUEUE } from './outbox.constants.js';

/** Nothing consumes events yet. Checkout, emails and read models will subscribe here. */
@Processor(DOMAIN_EVENTS_QUEUE)
export class DomainEventsProcessor extends WorkerHost {
  private readonly logger = new Logger(DomainEventsProcessor.name);

  process(job: Job<{ topic: string }>): Promise<void> {
    this.logger.debug(`No consumer for ${job.data.topic}`);

    return Promise.resolve();
  }
}
