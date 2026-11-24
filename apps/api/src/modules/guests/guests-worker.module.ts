import { Module } from '@nestjs/common';

import { CatalogWorkerModule } from '../catalog/index.js';
import { EventsWorkerModule } from '../events/index.js';
import { InventoryWorkerModule } from '../inventory/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PaidOrdersWorkerModule } from '../paid-orders/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingWorkerModule } from '../ticketing/index.js';

import { GuestWriter } from './application/guest-writer.js';
import { GuestsService } from './application/guests.service.js';

/**
 * The worker's side of guests: only what a palace family's passes need, which the worker issues
 * and revokes as a booking changes (decision 934). It has no controllers, so no HTTP code loads.
 */
@Module({
  imports: [
    CatalogWorkerModule,
    EventsWorkerModule,
    InventoryWorkerModule,
    OrdersWorkerModule,
    PaidOrdersWorkerModule,
    PlatformSettingsModule,
    TicketingWorkerModule,
  ],
  providers: [GuestsService, GuestWriter],
  exports: [GuestsService],
})
export class GuestsWorkerModule {}
