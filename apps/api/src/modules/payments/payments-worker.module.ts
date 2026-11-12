import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { PlatformSettingsModule } from '../platform-settings/index.js';

import {
  ACCOUNT_RECONCILIATION_QUEUE,
  AccountReconciliationProcessor,
} from './application/account-reconciliation.processor.js';
import { AccountReconciliation } from './application/account-reconciliation.service.js';
import { PaymentProviders } from './application/payment-providers.js';
import { PayoutAccountWriter } from './application/payout-account-writer.service.js';
import { PayoutAccountsService } from './application/payout-accounts.service.js';
import { StripeWebhookHandler } from './application/stripe-webhook.handler.js';
import { StripeWebhookProcessor } from './application/stripe-webhook.processor.js';
import { EsewaApi } from './infrastructure/esewa-api.js';
import { HttpEsewaApi } from './infrastructure/esewa-http-api.js';
import { EsewaPayments } from './infrastructure/esewa-payments.js';
import { KhaltiApi } from './infrastructure/khalti-api.js';
import { HttpKhaltiApi } from './infrastructure/khalti-http-api.js';
import { KhaltiPayments } from './infrastructure/khalti-payments.js';
import { PaymentAccountsRepository } from './infrastructure/payment-accounts.repository.js';
import { StripeApi } from './infrastructure/stripe-api.js';
import { StripeGateway } from './infrastructure/stripe-gateway.js';
import { StripePayments } from './infrastructure/stripe-payments.js';
import { WebhookEventsRepository } from './infrastructure/webhook-events.repository.js';

/** The worker's side of payments. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [
    BullModule.registerQueue({ name: ACCOUNT_RECONCILIATION_QUEUE }),
    OutboxWorkerModule,
    PlatformSettingsModule,
  ],
  providers: [
    AccountReconciliation,
    AccountReconciliationProcessor,
    PaymentAccountsRepository,
    PaymentProviders,
    PayoutAccountsService,
    PayoutAccountWriter,
    StripeWebhookHandler,
    StripePayments,
    StripeWebhookProcessor,
    WebhookEventsRepository,
    { provide: StripeApi, useClass: StripeGateway },
    { provide: KhaltiApi, useClass: HttpKhaltiApi },
    KhaltiPayments,
    { provide: EsewaApi, useClass: HttpEsewaApi },
    EsewaPayments,
  ],
  exports: [PaymentProviders, StripeApi],
})
export class PaymentsWorkerModule {}
