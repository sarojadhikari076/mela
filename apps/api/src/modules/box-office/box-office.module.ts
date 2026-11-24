import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { InvoicesModule } from '../invoices/index.js';
import { OrdersModule } from '../orders/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PaidOrdersModule } from '../paid-orders/index.js';
import { PayoutsModule } from '../payouts/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { BoxOfficeController } from './api/box-office.controller.js';
import { AllocationsService } from './application/allocations.service.js';
import { BoxOfficeBuyers } from './application/box-office-buyers.js';
import { BoxOfficeEvents } from './application/box-office-events.service.js';
import { BoxOfficeReports } from './application/box-office-reports.service.js';
import { BoxOfficeSales } from './application/box-office-sales.service.js';
import { SellerUsage } from './application/seller-usage.js';
import { AllocationsRepository } from './infrastructure/allocations.repository.js';
import { BoxOfficeOrdersRepository } from './infrastructure/box-office-orders.repository.js';

/**
 * The box office (doc 07, decisions 456 to 458). Sits above `orders`, `inventory`, `catalog` and
 * `ticketing`, like `guests`, and has no worker side: a sale's tickets, email and SMS go through
 * the order's own outbox event.
 */
@Module({
  imports: [
    CatalogModule,
    EventsModule,
    InventoryModule,
    OrdersModule,
    PaidOrdersModule,
    OrganizationsModule,
    InvoicesModule,
    PayoutsModule,
    PlatformSettingsModule,
    TicketingModule,
  ],
  controllers: [BoxOfficeController],
  providers: [
    AllocationsRepository,
    AllocationsService,
    BoxOfficeBuyers,
    BoxOfficeEvents,
    BoxOfficeOrdersRepository,
    BoxOfficeReports,
    SellerUsage,
    BoxOfficeSales,
    SmsSender,
  ],
})
export class BoxOfficeModule {}
