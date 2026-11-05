import { Module } from '@nestjs/common';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PaymentsModule } from '../payments/index.js';
import { PromotionsModule } from '../promotions/index.js';

import { CheckoutsController } from './api/checkouts.controller.js';
import { CheckoutCompletion } from './application/checkout-completion.service.js';
import { CheckoutsService } from './application/checkouts.service.js';
import { PaymentReconciliation } from './application/payment-reconciliation.service.js';
import { CheckoutsRepository } from './infrastructure/checkouts.repository.js';

@Module({
  imports: [
    CatalogModule,
    EventsModule,
    InventoryModule,
    OrdersModule,
    OrganizationsModule,
    PaymentsModule,
    PromotionsModule,
  ],
  controllers: [CheckoutsController],
  providers: [CheckoutCompletion, CheckoutsRepository, CheckoutsService, PaymentReconciliation],
})
export class CheckoutModule {}
