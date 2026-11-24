import { Module } from '@nestjs/common';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { InvoicesModule } from '../invoices/index.js';
import { MessagingModule } from '../messaging/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PaidOrdersModule } from '../paid-orders/index.js';
import { PaymentsModule } from '../payments/index.js';
import { PayoutsModule } from '../payouts/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { PromotionsModule } from '../promotions/index.js';

import { CheckoutsController } from './api/checkouts.controller.js';
import { CheckoutAccess } from './application/checkout-access.js';
import { CheckoutCompletion } from './application/checkout-completion.service.js';
import { CheckoutPayments } from './application/checkout-payments.service.js';
import { CheckoutPhone } from './application/checkout-phone.service.js';
import { CheckoutViews } from './application/checkout-views.js';
import { CheckoutsService } from './application/checkouts.service.js';
import { PaymentReconciliation } from './application/payment-reconciliation.service.js';
import { PaymentWithdrawal } from './application/payment-withdrawal.js';
import { CheckoutPhoneRepository } from './infrastructure/checkout-phone.repository.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

@Module({
  imports: [
    CatalogModule,
    EventsModule,
    InventoryModule,
    MessagingModule,
    OrdersModule,
    PaidOrdersModule,
    OrganizationsModule,
    PaymentsModule,
    InvoicesModule,
    PayoutsModule,
    PlatformSettingsModule,
    PromotionsModule,
  ],
  controllers: [CheckoutsController],
  providers: [
    BotCheckService,
    CheckoutAccess,
    PaymentWithdrawal,
    CheckoutCompletion,
    CheckoutPayments,
    CheckoutPhone,
    CheckoutPhoneRepository,
    CheckoutsRepository,
    CheckoutsService,
    CheckoutViews,
    PaymentReconciliation,
  ],
})
export class CheckoutModule {}
