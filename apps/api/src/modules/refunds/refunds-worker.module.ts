import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { EventsWorkerModule } from '../events/index.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PaymentsWorkerModule } from '../payments/index.js';
import { PayoutsWorkerModule } from '../payouts/index.js';
import { PromotionsWorkerModule } from '../promotions/index.js';
import { TicketingWorkerModule } from '../ticketing/index.js';

import { OrderNoticesHandler } from './application/order-notices.handler.js';
import { RefundChangedHandler } from './application/refund-changed.handler.js';
import { REFUND_RUNS_QUEUE, RefundRunsProcessor } from './application/refund-runs.processor.js';
import { RefundRunsService } from './application/refund-runs.service.js';
import { RefundSettlement } from './application/refund-settlement.service.js';
import { REFUND_SWEEP_QUEUE, RefundSweepProcessor } from './application/refund-sweep.processor.js';
import { RefundsOwedHandler } from './application/refunds-owed.handler.js';
import { RefundsOwed } from './application/refunds-owed.service.js';
import { RefundsService } from './application/refunds.service.js';
import { RefundRunsRepository } from './infrastructure/refund-runs.repository.js';
import { RefundsRepository } from './infrastructure/refunds.repository.js';

/** The worker's side of refunds. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    EventsWorkerModule,
    InventoryWorkerModule,
    OrdersWorkerModule,
    OutboxWorkerModule,
    PaymentsWorkerModule,
    PayoutsWorkerModule,
    PromotionsWorkerModule,
    TicketingWorkerModule,
    BullModule.registerQueue({ name: REFUND_SWEEP_QUEUE }),
    BullModule.registerQueue({ name: REFUND_RUNS_QUEUE }),
  ],
  providers: [
    EmailSender,
    OrderNoticesHandler,
    RefundChangedHandler,
    RefundRunsProcessor,
    RefundRunsRepository,
    RefundRunsService,
    RefundsOwed,
    RefundsOwedHandler,
    RefundSettlement,
    RefundSweepProcessor,
    RefundsRepository,
    RefundsService,
  ],
  exports: [RefundsOwed],
})
export class RefundsWorkerModule {}
