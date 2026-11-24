import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { EventsWorkerModule } from '../events/index.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { InvoicesWorkerModule } from '../invoices/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PaidOrdersWorkerModule } from '../paid-orders/index.js';
import { PaymentsWorkerModule } from '../payments/index.js';
import { PayoutsWorkerModule } from '../payouts/index.js';
import { PromotionsWorkerModule } from '../promotions/index.js';

import { CheckoutCompletion } from './application/checkout-completion.service.js';
import {
  DATA_RETENTION_QUEUE,
  DataRetentionProcessor,
} from './application/data-retention.processor.js';
import { ExpiredCheckoutsHandler } from './application/expired-checkouts.handler.js';
import { LatePaymentEmailHandler } from './application/late-payment-email.handler.js';
import {
  PAYMENT_RECONCILIATION_QUEUE,
  PaymentReconciliationProcessor,
} from './application/payment-reconciliation.processor.js';
import { PaymentReconciliation } from './application/payment-reconciliation.service.js';
import { PaymentSucceededHandler } from './application/payment-succeeded.handler.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

/** The worker's side of checkout. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    BullModule.registerQueue({ name: DATA_RETENTION_QUEUE }),
    BullModule.registerQueue({ name: PAYMENT_RECONCILIATION_QUEUE }),
    EventsWorkerModule,
    InventoryWorkerModule,
    OrdersWorkerModule,
    PaidOrdersWorkerModule,
    OutboxWorkerModule,
    PaymentsWorkerModule,
    InvoicesWorkerModule,
    PayoutsWorkerModule,
    PromotionsWorkerModule,
  ],
  providers: [
    CheckoutCompletion,
    CheckoutsRepository,
    DataRetentionProcessor,
    EmailSender,
    ExpiredCheckoutsHandler,
    LatePaymentEmailHandler,
    PaymentReconciliation,
    PaymentReconciliationProcessor,
    PaymentSucceededHandler,
  ],
})
export class CheckoutWorkerModule {}
