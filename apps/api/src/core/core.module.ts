import { Module } from '@nestjs/common';

import { EnvModule } from './config/env.module.js';
import { DatabaseModule } from './database/database.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { QueueModule } from './queue/queue.module.js';
import { RedisModule } from './redis/redis.module.js';
import { TenancyModule } from './tenancy/tenancy.module.js';

/** The infrastructure both the HTTP and worker processes need. */
@Module({
  imports: [EnvModule, LoggingModule, DatabaseModule, QueueModule, RedisModule, TenancyModule],
  exports: [DatabaseModule, RedisModule],
})
export class CoreModule {}
