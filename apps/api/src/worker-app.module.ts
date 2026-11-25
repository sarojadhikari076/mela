import { Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';

import { CoreModule } from '#core/core.module.js';
import { HeartbeatWorkerModule } from '#core/heartbeat/heartbeat-worker.module.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { BookingsWorkerModule } from './modules/bookings/index.js';
import { BuyersWorkerModule } from './modules/buyers/index.js';
import { CatalogWorkerModule } from './modules/catalog/index.js';
import { CheckoutWorkerModule } from './modules/checkout/index.js';
import { ComplaintsWorkerModule } from './modules/complaints/index.js';
import { DiscoveryWorkerModule } from './modules/discovery/index.js';
import { HostsWorkerModule } from './modules/hosts/index.js';
import { IdentityWorkerModule } from './modules/identity/index.js';
import { InventoryWorkerModule } from './modules/inventory/index.js';
import { IssuesWorkerModule } from './modules/issues/index.js';
import { MediaWorkerModule } from './modules/media/index.js';
import { OccasionsWorkerModule } from './modules/occasions/index.js';
import { OrganizationsWorkerModule } from './modules/organizations/index.js';
import { PaymentsWorkerModule } from './modules/payments/index.js';
import { PlatformAdminWorkerModule } from './modules/platform-admin/index.js';
import { PrivacyWorkerModule } from './modules/privacy/index.js';
import { PromotionsWorkerModule } from './modules/promotions/index.js';
import { RefundsWorkerModule } from './modules/refunds/index.js';
import { TicketingWorkerModule } from './modules/ticketing/index.js';

@Module({
  imports: [
    // First, so a report carries the job it came from. It does nothing without a DSN.
    SentryModule.forRoot(),
    CoreModule,
    HeartbeatWorkerModule,
    IdentityWorkerModule,
    OutboxWorkerModule,
    CatalogWorkerModule,
    DiscoveryWorkerModule,
    ComplaintsWorkerModule,
    CheckoutWorkerModule,
    InventoryWorkerModule,
    BookingsWorkerModule,
    HostsWorkerModule,
    OccasionsWorkerModule,
    BuyersWorkerModule,
    MediaWorkerModule,
    OrganizationsWorkerModule,
    PaymentsWorkerModule,
    PlatformAdminWorkerModule,
    PromotionsWorkerModule,
    PrivacyWorkerModule,
    TicketingWorkerModule,
    RefundsWorkerModule,
    IssuesWorkerModule,
  ],
})
export class WorkerAppModule {}
