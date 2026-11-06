import { InjectQueue, Processor } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';

import { ReportingWorkerHost } from '../queue/reporting-worker-host.js';

import {
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_KEY,
  HEARTBEAT_QUEUE,
  HEARTBEAT_SCHEDULER_ID,
  HEARTBEAT_TTL_SECONDS,
} from './heartbeat.constants.js';

/**
 * Records that the worker is alive. The API reads the result, so a health check
 * proves the whole queue path: scheduler, Redis, worker and back.
 */
@Processor(HEARTBEAT_QUEUE)
export class HeartbeatProcessor extends ReportingWorkerHost implements OnApplicationBootstrap {
  constructor(@InjectQueue(HEARTBEAT_QUEUE) private readonly queue: Queue) {
    super();
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      HEARTBEAT_SCHEDULER_ID,
      { every: HEARTBEAT_INTERVAL_MS },
      { name: 'beat', opts: { attempts: 1, removeOnComplete: true, removeOnFail: { count: 10 } } },
    );
  }

  async process(): Promise<void> {
    const redis = await this.queue.getBackend().client;

    await redis.set(HEARTBEAT_KEY, new Date().toISOString(), { EX: HEARTBEAT_TTL_SECONDS });
  }
}
