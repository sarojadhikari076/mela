import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

/** Retries, backoff and retention for every job, so a queue can't quietly drop failures. */
const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 1_000 },
  removeOnComplete: { count: 1_000 },
  removeOnFail: false,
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
