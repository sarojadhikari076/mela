import { Module } from '@nestjs/common';

import { CatalogModule } from '../catalog/index.js';
import { EventsModule } from '../events/index.js';
import { InventoryModule } from '../inventory/index.js';
import { OrdersModule } from '../orders/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule } from '../ticketing/index.js';

import { GuestsController } from './api/guests.controller.js';
import { GuestImportsService } from './application/guest-imports.service.js';
import { GuestWriter } from './application/guest-writer.js';
import { GuestsService } from './application/guests.service.js';
import { GuestImportsRepository } from './infrastructure/guest-imports.repository.js';

/**
 * Guest lists. Sits above `orders`, `inventory`, `catalog` and `ticketing`, like `refunds`. It has
 * no worker side, because a guest's tickets and email go through the order's own outbox event.
 */
@Module({
  imports: [
    CatalogModule,
    EventsModule,
    InventoryModule,
    OrdersModule,
    PlatformSettingsModule,
    TicketingModule,
  ],
  controllers: [GuestsController],
  providers: [GuestImportsRepository, GuestImportsService, GuestsService, GuestWriter],
  // A palace family's household passes are guests of the function's event (P2c).
  exports: [GuestsService],
})
export class GuestsModule {}
