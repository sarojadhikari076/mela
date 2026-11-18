import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { PlatformSettingsModule } from '../platform-settings/index.js';

import { PublicCapabilitiesController } from './api/public-capabilities.controller.js';
import { StripeWebhooksController } from './api/stripe-webhooks.controller.js';
import { StripeController } from './api/stripe.controller.js';
import { AccountReconciliation } from './application/account-reconciliation.service.js';
import { PaymentProviders } from './application/payment-providers.js';
import { PayoutAccountWriter } from './application/payout-account-writer.service.js';
import { PayoutAccountsService } from './application/payout-accounts.service.js';
import { PublicCapabilitiesService } from './application/public-capabilities.js';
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

@Module({
  imports: [PlatformSettingsModule],
  controllers: [PublicCapabilitiesController, StripeController, StripeWebhooksController],
  providers: [
    AccountReconciliation,
    PaymentAccountsRepository,
    PaymentProviders,
    PayoutAccountsService,
    PayoutAccountWriter,
    PublicCapabilitiesService,
    SmsSender,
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
export class PaymentsModule {}
