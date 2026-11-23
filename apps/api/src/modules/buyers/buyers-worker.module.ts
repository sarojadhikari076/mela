import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { FamilyBookingsModule } from '../bookings/index.js';
import { FamilyReach, DelegatesRepository } from '../hosts/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingWorkerModule } from '../ticketing/index.js';

import { AccountContactCodeHandler } from './application/account-contact-code.handler.js';

/** The worker's side: it sends the code that proves a contact for an account (decision 1033). */
@Module({
  imports: [
    FamilyBookingsModule,
    OrdersWorkerModule,
    OutboxWorkerModule,
    PlatformSettingsModule,
    TicketingWorkerModule,
  ],
  providers: [AccountContactCodeHandler, DelegatesRepository, FamilyReach],
})
export class BuyersWorkerModule {}
