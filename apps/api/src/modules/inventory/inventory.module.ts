import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { PoolsController } from './api/pools.controller.js';
import { PoolsService } from './application/pools.service.js';
import { PoolsRepository } from './infrastructure/pools.repository.js';

@Module({
  imports: [EventsModule],
  controllers: [PoolsController],
  providers: [PoolsRepository, PoolsService],
  exports: [PoolsService],
})
export class InventoryModule {}
