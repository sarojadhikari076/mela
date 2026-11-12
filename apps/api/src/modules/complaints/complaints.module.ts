import { Module } from '@nestjs/common';

import { OrdersModule } from '../orders/index.js';

import { ComplaintsController } from './api/complaints.controller.js';
import { ComplaintsService } from './application/complaints.service.js';
import { ComplaintsRepository } from './infrastructure/complaints.repository.js';

/** Buyers' complaints to Mela (decision 501). Staff work them through `platform-admin`. */
@Module({
  imports: [OrdersModule],
  controllers: [ComplaintsController],
  providers: [ComplaintsService, ComplaintsRepository],
  exports: [ComplaintsRepository],
})
export class ComplaintsModule {}
