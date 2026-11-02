import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PaymentsWorkerModule } from '../payments/index.js';
import { PromotionsWorkerModule } from '../promotions/index.js';
import { CheckoutCompletion } from './application/checkout-completion.service.js';
import {
  DATA_RETENTION_QUEUE,
  DataRetentionProcessor,
} from './application/data-retention.processor.js';
import { ExpiredCheckoutsHandler } from './application/expired-checkouts.handler.js';
import { PaymentSucceededHandler } from './application/payment-succeeded.handler.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

/** The worker's side of checkout. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    BullModule.registerQueue({ name: DATA_RETENTION_QUEUE }),
    InventoryWorkerModule,
    OrdersWorkerModule,
    OutboxWorkerModule,
    PaymentsWorkerModule,
    PromotionsWorkerModule,
  ],
  providers: [
    CheckoutCompletion,
    CheckoutsRepository,
    DataRetentionProcessor,
    ExpiredCheckoutsHandler,
    PaymentSucceededHandler,
  ],
})
export class CheckoutWorkerModule {}
