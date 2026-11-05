import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';

import { PoolsController } from './api/pools.controller.js';
import { HoldsService } from './application/holds.service.js';
import { PoolsService } from './application/pools.service.js';
import { HoldsRepository } from './infrastructure/holds.repository.js';
import { PoolsRepository } from './infrastructure/pools.repository.js';

@Module({
  imports: [EventsModule],
  controllers: [PoolsController],
  providers: [PoolsRepository, PoolsService, HoldsRepository, HoldsService],
  exports: [PoolsService, HoldsService],
})
export class InventoryModule {}
