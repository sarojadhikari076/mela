import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EXPIRE_HOLDS_QUEUE, ExpireHoldsProcessor } from './application/expire-holds.processor.js';
import { HoldsService } from './application/holds.service.js';
import { HoldsRepository } from './infrastructure/holds.repository.js';

/** The worker's side of inventory. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [BullModule.registerQueue({ name: EXPIRE_HOLDS_QUEUE })],
  providers: [HoldsRepository, HoldsService, ExpireHoldsProcessor],
})
export class InventoryWorkerModule {}
