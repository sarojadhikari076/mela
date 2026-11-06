import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import {
  ACCOUNT_RECONCILIATION_QUEUE,
  AccountReconciliationProcessor,
} from './application/account-reconciliation.processor.js';
import { AccountReconciliation } from './application/account-reconciliation.service.js';
import { PayoutAccountWriter } from './application/payout-account-writer.service.js';
import { PayoutAccountsService } from './application/payout-accounts.service.js';
import { StripeWebhookHandler } from './application/stripe-webhook.handler.js';
import { StripeWebhookProcessor } from './application/stripe-webhook.processor.js';
import { PaymentAccountsRepository } from './infrastructure/payment-accounts.repository.js';
import { PaymentGateway } from './infrastructure/payment-gateway.js';
import { StripeGateway } from './infrastructure/stripe-gateway.js';
import { WebhookEventsRepository } from './infrastructure/webhook-events.repository.js';

/** The worker's side of payments. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [BullModule.registerQueue({ name: ACCOUNT_RECONCILIATION_QUEUE }), OutboxWorkerModule],
  providers: [
    AccountReconciliation,
    AccountReconciliationProcessor,
    PaymentAccountsRepository,
    PayoutAccountsService,
    PayoutAccountWriter,
    StripeWebhookHandler,
    StripeWebhookProcessor,
    WebhookEventsRepository,
    { provide: PaymentGateway, useClass: StripeGateway },
  ],
  exports: [PaymentAccountsRepository, PaymentGateway, PayoutAccountsService],
})
export class PaymentsWorkerModule {}
