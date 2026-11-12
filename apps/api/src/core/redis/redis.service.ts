import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';

import { EnvService } from '../config/env.service.js';

/**
 * A plain Redis connection for short-lived state. BullMQ keeps its own connections. It closes
 * last, as `PrismaService` does, because ioredis does not reconnect after `disconnect()`.
 */
@Injectable()
export class RedisService extends Redis implements OnApplicationShutdown {
  constructor(env: EnvService) {
    // Fail a command quickly during an outage, instead of holding the request open.
    super(env.get('REDIS_URL'), { maxRetriesPerRequest: 1 });
  }

  onApplicationShutdown(): void {
    this.disconnect();
  }
}
