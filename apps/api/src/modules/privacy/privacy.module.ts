import { Module } from '@nestjs/common';

import { TicketingModule } from '../ticketing/index.js';

import { BuyerDataController } from './api/privacy.controller.js';
import { BuyerDataService } from './application/buyer-data.service.js';
import { BuyerDataRepository } from './infrastructure/buyer-data.repository.js';

@Module({
  imports: [TicketingModule],
  controllers: [BuyerDataController],
  providers: [BuyerDataRepository, BuyerDataService],
})
export class PrivacyModule {}
