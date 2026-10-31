import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createDatabaseAdapter, PrismaClient } from '@ticketpulse/db';

import { EnvService } from '../config/env.service.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(env: EnvService) {
    super({ adapter: createDatabaseAdapter(env.get('DATABASE_URL')) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
