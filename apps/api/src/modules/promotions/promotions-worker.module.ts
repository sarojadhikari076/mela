import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';

import { ReleaseExpiredPromosHandler } from './application/release-expired-promos.handler.js';
import { PromoRedemptionsRepository } from './infrastructure/promo-redemptions.repository.js';

/** The worker's side of promotions. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [OutboxWorkerModule],
  providers: [PromoRedemptionsRepository, ReleaseExpiredPromosHandler],
  exports: [PromoRedemptionsRepository],
})
export class PromotionsWorkerModule {}
