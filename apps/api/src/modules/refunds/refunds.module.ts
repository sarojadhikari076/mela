import { Module } from '@nestjs/common';

import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { OrdersModule } from '../orders/index.js';
import { PaymentsModule } from '../payments/index.js';
import { PayoutsModule } from '../payouts/index.js';
import { PlatformLogModule } from '../platform-admin/index.js';
import { PromotionsModule } from '../promotions/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { PlatformRefundsController } from './api/platform-refunds.controller.js';
import { RefundRunsController } from './api/refund-runs.controller.js';
import { RefundsController } from './api/refunds.controller.js';
import { RefundRunsService } from './application/refund-runs.service.js';
import { RefundSettlement } from './application/refund-settlement.service.js';
import { RefundsByHand } from './application/refunds-by-hand.service.js';
import { RefundsOwed } from './application/refunds-owed.service.js';
import { RefundsService } from './application/refunds.service.js';
import { RefundRunsRepository } from './infrastructure/refund-runs.repository.js';
import { RefundsByHandRepository } from './infrastructure/refunds-by-hand.repository.js';
import { RefundsRepository } from './infrastructure/refunds.repository.js';

@Module({
  imports: [
    EventsModule,
    InventoryModule,
    OrdersModule,
    PaymentsModule,
    PayoutsModule,
    PlatformLogModule,
    PromotionsModule,
    TicketingModule,
  ],
  controllers: [PlatformRefundsController, RefundRunsController, RefundsController],
  exports: [RefundsOwed],
  providers: [
    RefundRunsRepository,
    RefundRunsService,
    RefundsByHand,
    RefundsByHandRepository,
    RefundsOwed,
    RefundSettlement,
    RefundsRepository,
    RefundsService,
  ],
})
export class RefundsModule {}
