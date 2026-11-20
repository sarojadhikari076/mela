import { Module } from '@nestjs/common';

import { GiftsPrivacyModule } from '../gifts/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { BuyerDataController } from './api/privacy.controller.js';
import { BuyerDataService } from './application/buyer-data.service.js';
import { ErasureService } from './application/erasure.service.js';
import { BuyerDataRepository } from './infrastructure/buyer-data.repository.js';
import { ErasureRepository } from './infrastructure/erasure.repository.js';

@Module({
  imports: [GiftsPrivacyModule, TicketingModule],
  controllers: [BuyerDataController],
  providers: [BuyerDataRepository, BuyerDataService, ErasureRepository, ErasureService],
})
export class PrivacyModule {}
