import { Module } from '@nestjs/common';

import { AuditLogModule } from './audit/audit-log.js';
import { EnvModule } from './config/env.module.js';
import { DatabaseModule } from './database/database.module.js';
import { LiveModule } from './live/live.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { OccasionScopeModule } from './occasion-scope/occasion-scope.module.js';
import { QueueModule } from './queue/queue.module.js';
import { RedisModule } from './redis/redis.module.js';
import { TenancyModule } from './tenancy/tenancy.module.js';
import { ClockModule } from './time/clock.js';

/** The infrastructure both the HTTP and worker processes need. */
@Module({
  imports: [
    AuditLogModule,
    EnvModule,
    LoggingModule,
    DatabaseModule,
    LiveModule,
    QueueModule,
    RedisModule,
    TenancyModule,
    OccasionScopeModule,
    ClockModule,
  ],
  exports: [DatabaseModule, RedisModule],
})
export class CoreModule {}
