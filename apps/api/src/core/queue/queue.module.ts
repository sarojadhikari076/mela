import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

/** A week, in seconds. Long enough to diagnose a failure on Monday that happened on Friday. */
const FAILED_JOB_RETENTION_SECONDS = 7 * 24 * 60 * 60;

/**
 * Retries, backoff and retention for every job, so a queue can't quietly drop failures.
 *
 * `removeOnFail` is bounded rather than `false`. Keeping every failure forever reads as the safe
 * choice, but Redis runs `noeviction` (`infra/compose.yaml`), so an unbounded failed set does not
 * degrade — it fills the instance and takes the queue down with it. One permanently-broken handler
 * writes five records per occurrence, and a job that fails hourly never stops. A week and a
 * ceiling keep the diagnosis and lose the outage; `ReportingWorkerHost` has already reported the
 * last attempt to Sentry by then, so nothing depends on the record itself.
 */
const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 1_000 },
  removeOnComplete: { count: 1_000 },
  removeOnFail: { age: FAILED_JOB_RETENTION_SECONDS, count: 10_000 },
} as const;

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [EnvService],
      useFactory: (env: EnvService) => {
        const url = new URL(env.get('REDIS_URL'));
        const { hostname, port, password, username, protocol, pathname } = url;
        // The database index, which the browser suite uses to keep its queues off the dev stack's.
        const database = Number(pathname.replace('/', '') || 0);

        return {
          connection: {
            host: hostname,
            port: Number(port || 6379),
            db: database,
            ...(username && { username: decodeURIComponent(username) }),
            ...(password && { password: decodeURIComponent(password) }),
            ...(protocol === 'rediss:' && { tls: {} }),
          },
          defaultJobOptions,
        };
      },
    }),
  ],
})
export class QueueModule {}
