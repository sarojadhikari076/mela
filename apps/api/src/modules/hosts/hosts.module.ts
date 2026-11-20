import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { FamilyBookingsModule } from '../bookings/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule, TicketingWorkerModule } from '../ticketing/index.js';

import { FamilyController } from './api/family.controller.js';
import { Delegates } from './application/delegates.service.js';
import { FamilyCodeHandler, FamilyCodes } from './application/family-codes.js';
import { FamilyPages } from './application/family-pages.js';
import { FamilyReach } from './application/family-reach.js';
import { DelegatesRepository } from './infrastructure/delegates.repository.js';

/**
 * The family pack (doc 22, P2; decision 921): the family's own access to their booking, and the
 * people they trust with it. A module of its own beside `bookings`, which it reads only through
 * `FamilyBookings`; its routes answer to a family's proof of their number, never to a venue's role.
 */
@Module({
  imports: [FamilyBookingsModule, PlatformSettingsModule, TicketingModule],
  controllers: [FamilyController],
  providers: [Delegates, DelegatesRepository, FamilyCodes, FamilyPages, FamilyReach],
})
export class HostsModule {}

/** The worker's side: it texts the code that proves a family's number. */
@Module({
  imports: [
    FamilyBookingsModule,
    OutboxWorkerModule,
    PlatformSettingsModule,
    TicketingWorkerModule,
  ],
  providers: [DelegatesRepository, FamilyCodeHandler, FamilyReach],
})
export class HostsWorkerModule {}
