import { Module } from '@nestjs/common';

import { InventoryModule } from '../inventory/index.js';
import { OrdersModule } from '../orders/index.js';
import { PaymentsModule } from '../payments/index.js';
import { PromotionsModule } from '../promotions/index.js';
import { TicketingModule } from '../ticketing/index.js';
import { RefundsController } from './api/refunds.controller.js';
import { RefundSettlement } from './application/refund-settlement.service.js';
import { RefundsService } from './application/refunds.service.js';
import { RefundsRepository } from './infrastructure/refunds.repository.js';

@Module({
  imports: [InventoryModule, OrdersModule, PaymentsModule, PromotionsModule, TicketingModule],
  controllers: [RefundsController],
  providers: [RefundSettlement, RefundsRepository, RefundsService],
})
export class RefundsModule {}
