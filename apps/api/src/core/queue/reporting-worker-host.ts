import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Logger, type BeforeApplicationShutdown, type OnModuleDestroy } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Job } from 'bullmq';

/**
 * What every processor extends, so a job that runs out of retries is reported once rather than
 * ending quietly in the failed set. Doc 10's alerts need a person to hear about an instalment
 * charge that never happened, and this is where that starts.
 *
 * Only the last attempt is reported: a job that fails twice and succeeds on the third is the
 * queue working as intended, and reporting each attempt would bury the failures that matter.
 *
 * It also stops its worker when the process is told to stop, before the database and Redis close
 * in `onApplicationShutdown`. `@nestjs/bullmq` closes workers in that same phase, and which of the
 * two goes first depends on the order Nest found the modules in (decision 461).
 */
export abstract class ReportingWorkerHost
  extends WorkerHost
  implements OnModuleDestroy, BeforeApplicationShutdown
{
  private readonly failures = new Logger('JobFailure');

  /** Every worker stops taking jobs at once, rather than one module after another. */
  onModuleDestroy(): void {
    // Awaited below, where anything it throws is reported.
    this.worker.close().catch(() => undefined);
  }

  /** Waits for the jobs it is running, which still need the database and Redis. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.worker.close();
  }

  /**
   * `finishedOn` is set only when a job goes to the failed set for good, which is what counts. An
   * attempt count alone misses a job that fails before its attempts run out: one that throws
   * `UnrecoverableError`, and, through it, one BullMQ gives up on for stalling past its limit,
   * which is how a worker that crashes mid-job twice leaves a paid order with no tickets.
   */
  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    if (job !== undefined && job.finishedOn === undefined) {
      return;
    }

    const context = { job: job?.name ?? 'unknown', queue: job?.queueName ?? 'unknown' };

    this.failures.error({ ...context, err: error }, 'A job failed for the last time');
    Sentry.captureException(error, { tags: context });
  }

  /**
   * A job whose lock lapsed, because its worker died or was starved, goes back to wait to run
   * again. Rare and worth knowing about, because it is the first sign of a worker in trouble.
   */
  @OnWorkerEvent('stalled')
  onStalled(jobId: string): void {
    this.failures.warn({ jobId, queue: this.worker.name }, 'A job stalled and will run again');
  }
}
