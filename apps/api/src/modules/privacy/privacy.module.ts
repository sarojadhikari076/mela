import { Module } from '@nestjs/common';

import { AbroadPrivacyModule } from '../abroad/index.js';
import { GiftsPrivacyModule } from '../gifts/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { BuyerDataController } from './api/privacy.controller.js';
import { BuyerDataService } from './application/buyer-data.service.js';
import { ErasureService } from './application/erasure.service.js';
import { BuyerDataRepository } from './infrastructure/buyer-data.repository.js';
import { ErasureRepository } from './infrastructure/erasure.repository.js';
import { FamilyPackErasure } from './infrastructure/family-pack-erasure.js';

@Module({
  imports: [AbroadPrivacyModule, GiftsPrivacyModule, TicketingModule],
  controllers: [BuyerDataController],
  providers: [
    BuyerDataRepository,
    BuyerDataService,
    ErasureRepository,
    ErasureService,
    FamilyPackErasure,
  ],
  // A buyer account's own copy and its closing run through these (decision 1048).
  exports: [BuyerDataService, ErasureService],
})
export class PrivacyModule {}
