import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { FamilyBookingsModule } from '../bookings/index.js';
import { FamilyReach, DelegatesRepository } from '../hosts/index.js';
import { IdentityModule } from '../identity/index.js';
import { PushModule } from '../notifications/index.js';
import { OccasionReachModule } from '../occasions/index.js';
import { OrdersWorkerModule } from '../orders/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingWorkerModule } from '../ticketing/index.js';

import { AccountContactCodeHandler } from './application/account-contact-code.handler.js';
import { AccountDeletionCodeHandler } from './application/account-deletion-code.handler.js';
import { BuyerPushesHandler } from './application/buyer-pushes.handler.js';
import { AccountsReaching } from './infrastructure/accounts-reaching.js';
import { BuyerPushFacts } from './infrastructure/buyer-push-facts.js';
import { GuestAccountsModule } from './infrastructure/guest-accounts.js';

/**
 * The worker's side: it sends the codes that prove a contact for an account (decision 1033) and
 * close one (decision 1048), and Mela's pushes to the accounts that reach what happened (1050),
 * an invitation among them (ADR 0015), which `hosts` delivers through `GuestAccountsModule`.
 */
@Module({
  imports: [
    FamilyBookingsModule,
    GuestAccountsModule,
    IdentityModule,
    OccasionReachModule,
    OrdersWorkerModule,
    OutboxWorkerModule,
    PlatformSettingsModule,
    PushModule,
    TicketingWorkerModule,
  ],
  providers: [
    AccountContactCodeHandler,
    AccountDeletionCodeHandler,
    AccountsReaching,
    BuyerPushesHandler,
    BuyerPushFacts,
    DelegatesRepository,
    FamilyReach,
  ],
})
export class BuyersWorkerModule {}
