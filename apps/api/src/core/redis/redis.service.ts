import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';

import { EnvService } from '../config/env.service.js';

/** A plain Redis connection for short-lived state. BullMQ keeps its own connections. */
@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  constructor(env: EnvService) {
    // Fail a command quickly during an outage, instead of holding the request open.
    super(env.get('REDIS_URL'), { maxRetriesPerRequest: 1 });
  }

  onModuleDestroy(): void {
    this.disconnect();
  }
}
