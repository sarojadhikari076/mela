import { Module } from '@nestjs/common';

import { StripeWebhooksController } from './api/stripe-webhooks.controller.js';
import { StripeController } from './api/stripe.controller.js';
import { AccountReconciliation } from './application/account-reconciliation.service.js';
import { PayoutAccountWriter } from './application/payout-account-writer.service.js';
import { PayoutAccountsService } from './application/payout-accounts.service.js';
import { StripeWebhookProcessor } from './application/stripe-webhook.processor.js';
import { PaymentAccountsRepository } from './infrastructure/payment-accounts.repository.js';
import { PaymentGateway } from './infrastructure/payment-gateway.js';
import { StripeGateway } from './infrastructure/stripe-gateway.js';
import { WebhookEventsRepository } from './infrastructure/webhook-events.repository.js';

@Module({
  controllers: [StripeController, StripeWebhooksController],
  providers: [
    AccountReconciliation,
    PaymentAccountsRepository,
    PayoutAccountsService,
    PayoutAccountWriter,
    StripeWebhookProcessor,
    WebhookEventsRepository,
    { provide: PaymentGateway, useClass: StripeGateway },
  ],
  exports: [PaymentAccountsRepository, PaymentGateway, PayoutAccountsService],
})
export class PaymentsModule {}
