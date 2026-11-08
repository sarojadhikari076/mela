import { Processor } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { ReportingWorkerHost } from '../queue/reporting-worker-host.js';

import { DomainEventRegistry } from './domain-event-registry.js';
import { DOMAIN_EVENTS_CONCURRENCY, DOMAIN_EVENTS_QUEUE } from './outbox.constants.js';

/**
 * A handler that throws fails the job, so the queue retries it.
 *
 * This is the only queue given a concurrency: the rest are periodic sweeps, where BullMQ's default
 * of one at a time is what you want, because a sweep must not overlap itself.
 */
@Processor(DOMAIN_EVENTS_QUEUE, { concurrency: DOMAIN_EVENTS_CONCURRENCY })
export class DomainEventsProcessor extends ReportingWorkerHost {
  private readonly logger = new Logger(DomainEventsProcessor.name);

  constructor(private readonly registry: DomainEventRegistry) {
    super();
  }

  async process(job: Job<{ topic: string; payload: unknown }>): Promise<void> {
    const { topic, payload } = job.data;
    const handlers = this.registry.handlersFor(topic);

    if (handlers.length === 0) {
      this.logger.debug(`No consumer for ${topic}`);
      return;
    }

    // One consumer's failure mustn't stop the others. Its retry repeats them all, and they cope.
    const results = await Promise.allSettled(handlers.map((handler) => handler(payload)));
    const failure = results.find((result) => result.status === 'rejected');

    if (failure) {
      throw failure.reason;
    }
  }
}
