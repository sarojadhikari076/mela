import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { OrdersModule } from '../orders/index.js';
import { CheckinController } from './api/checkin.controller.js';
import { CheckinService } from './application/checkin.service.js';
import { ScansRepository } from './infrastructure/scans.repository.js';

@Module({
  imports: [EventsModule, OrdersModule],
  controllers: [CheckinController],
  providers: [CheckinService, ScansRepository],
})
export class CheckinModule {}
