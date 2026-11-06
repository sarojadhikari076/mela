import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Job } from 'bullmq';

/**
 * What every processor extends, so a job that runs out of retries is reported once rather than
 * ending quietly in the failed set. Doc 10's alerts need a person to hear about an instalment
 * charge that never happened, and this is where that starts.
 *
 * Only the last attempt is reported: a job that fails twice and succeeds on the third is the
 * queue working as intended, and reporting each attempt would bury the failures that matter.
 */
export abstract class ReportingWorkerHost extends WorkerHost {
  private readonly failures = new Logger('JobFailure');

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const attempts = job?.opts.attempts ?? 1;

    if ((job?.attemptsMade ?? attempts) < attempts) {
      return;
    }

    const context = { job: job?.name ?? 'unknown', queue: job?.queueName ?? 'unknown' };

    this.failures.error({ ...context, err: error }, 'A job failed for the last time');
    Sentry.captureException(error, { tags: context });
  }
}
