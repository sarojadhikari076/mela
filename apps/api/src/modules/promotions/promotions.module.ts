import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';

import { PromoCodesController } from './api/promo-codes.controller.js';
import { PromoCodesService } from './application/promo-codes.service.js';
import { PromoRedemptionsService } from './application/promo-redemptions.service.js';
import { PromoCodesRepository } from './infrastructure/promo-codes.repository.js';
import { PromoRedemptionsRepository } from './infrastructure/promo-redemptions.repository.js';

@Module({
  imports: [EventsModule],
  controllers: [PromoCodesController],
  providers: [
    PromoCodesRepository,
    PromoCodesService,
    PromoRedemptionsRepository,
    PromoRedemptionsService,
  ],
  exports: [PromoCodesService, PromoRedemptionsRepository, PromoRedemptionsService],
})
export class PromotionsModule {}
