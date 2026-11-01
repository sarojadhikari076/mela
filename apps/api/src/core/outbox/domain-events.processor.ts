import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { DomainEventRegistry } from './domain-event-registry.js';
import { DOMAIN_EVENTS_QUEUE } from './outbox.constants.js';

/** A handler that throws fails the job, so the queue retries it. */
@Processor(DOMAIN_EVENTS_QUEUE)
export class DomainEventsProcessor extends WorkerHost {
  private readonly logger = new Logger(DomainEventsProcessor.name);

  constructor(private readonly registry: DomainEventRegistry) {
    super();
  }

  async process(job: Job<{ topic: string; payload: unknown }>): Promise<void> {
    const handler = this.registry.find(job.data.topic);

    if (!handler) {
      this.logger.debug(`No consumer for ${job.data.topic}`);
      return;
    }

    await handler(job.data.payload);
  }
}
