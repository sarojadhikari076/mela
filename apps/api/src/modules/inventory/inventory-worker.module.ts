import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EventsWorkerModule } from '../events/index.js';

import { EXPIRE_HOLDS_QUEUE, ExpireHoldsProcessor } from './application/expire-holds.processor.js';
import { HoldsService } from './application/holds.service.js';
import { PoolsService } from './application/pools.service.js';
import { HoldsRepository } from './infrastructure/holds.repository.js';
import { PoolsRepository } from './infrastructure/pools.repository.js';

/** The worker's side of inventory. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [EventsWorkerModule, BullModule.registerQueue({ name: EXPIRE_HOLDS_QUEUE })],
  providers: [HoldsRepository, HoldsService, ExpireHoldsProcessor, PoolsRepository, PoolsService],
  exports: [HoldsService, PoolsService],
})
export class InventoryWorkerModule {}
