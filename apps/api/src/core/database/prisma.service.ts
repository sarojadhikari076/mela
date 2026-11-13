import { createDatabaseAdapter, PrismaClient } from '@mela/db';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

/**
 * Disconnects last, once the HTTP server has closed or the worker's jobs have finished, so a
 * request or a job under way when the process is told to stop still has its database (decision
 * 461). Nest calls `onModuleDestroy` before either.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
  constructor(env: EnvService) {
    super({
      adapter: createDatabaseAdapter(env.get('DATABASE_URL'), {
        max: env.get('DATABASE_POOL_MAX'),
      }),
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
