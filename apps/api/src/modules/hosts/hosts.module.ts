import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { FamilyBookingsModule } from '../bookings/index.js';
import { CatalogModule, CatalogWorkerModule } from '../catalog/index.js';
import { CheckinModule } from '../checkin/index.js';
import { ContactsModule } from '../contacts/index.js';
import { EventsModule, EventsWorkerModule } from '../events/index.js';
import { GuestsModule, GuestsWorkerModule } from '../guests/index.js';
import { MessagingModule } from '../messaging/index.js';
import { OccasionReachModule } from '../occasions/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule, TicketingWorkerModule } from '../ticketing/index.js';

import { FamilyGuestsController } from './api/family-guests.controller.js';
import { FamilyController } from './api/family.controller.js';
import { HouseholdInvitationsController } from './api/invitations.controller.js';
import { OccasionGuestsController } from './api/occasion-guests.controller.js';
import { VenueHeadcountController } from './api/venue-headcount.controller.js';
import { Delegates } from './application/delegates.service.js';
import { FamilyCodeHandler, FamilyCodes } from './application/family-codes.js';
import { FamilyReach } from './application/family-reach.js';
import { FamilyView } from './application/family-view.js';
import { FunctionFollower } from './application/function-follower.js';
import { FunctionPasses } from './application/function-passes.js';
import { FunctionReads } from './application/function-reads.js';
import { GuestBook } from './application/guest-book.js';
import { GuestContacts } from './application/guest-contacts.js';
import { GuestFunctions } from './application/guest-functions.js';
import { GuestTexts } from './application/guest-texts.js';
import { Households } from './application/households.service.js';
import { Invitations } from './application/invitations.service.js';
import { VenueHeadcount } from './application/venue-headcount.service.js';
import { FamilyAccessModule } from './family-access.module.js';
import { ContactInvitationsModule } from './infrastructure/contact-invitations.js';
import { DelegatesRepository } from './infrastructure/delegates.repository.js';
import { FunctionEventsRepository } from './infrastructure/function-events.repository.js';
import { HouseholdsRepository } from './infrastructure/households.repository.js';

/**
 * P2b's guests (decisions 926 to 929): households, their answers and the headcount; and P2c's
 * passes (930 to 933), on the function's private event.
 */
const GUESTS = [
  FunctionEventsRepository,
  FunctionPasses,
  FunctionReads,
  GuestBook,
  GuestFunctions,
  GuestTexts,
  Households,
  HouseholdsRepository,
  Invitations,
  VenueHeadcount,
];

/**
 * The family pack (doc 22, P2; decision 921): the family's own access to their booking, and the
 * people they trust with it. A module of its own beside `bookings`, which it reads only through
 * `FamilyBookings`; its routes answer to a family's proof of their number, never to a venue's role.
 */
@Module({
  imports: [
    CatalogModule,
    CheckinModule,
    ContactInvitationsModule,
    ContactsModule,
    EventsModule,
    FamilyAccessModule,
    FamilyBookingsModule,
    GuestsModule,
    MessagingModule,
    OccasionReachModule,
    PlatformSettingsModule,
    TicketingModule,
  ],
  controllers: [
    FamilyController,
    FamilyGuestsController,
    HouseholdInvitationsController,
    OccasionGuestsController,
    VenueHeadcountController,
  ],
  providers: [Delegates, FamilyCodes, FamilyView, GuestContacts, ...GUESTS],
})
export class HostsModule {}

/**
 * The worker's side: it texts the code that proves a family's number, and makes a function's event
 * and passes follow its booking (decision 934).
 */
@Module({
  imports: [
    CatalogWorkerModule,
    EventsWorkerModule,
    FamilyBookingsModule,
    GuestsWorkerModule,
    OccasionReachModule,
    OutboxWorkerModule,
    PlatformSettingsModule,
    TicketingWorkerModule,
  ],
  providers: [
    DelegatesRepository,
    FamilyCodeHandler,
    FamilyReach,
    FunctionEventsRepository,
    FunctionFollower,
    FunctionPasses,
    GuestFunctions,
    HouseholdsRepository,
  ],
})
export class HostsWorkerModule {}
