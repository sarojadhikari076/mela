import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { MessagingModule } from '../messaging/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { VenueReadsModule } from '../venues/index.js';

import { BookingQuotesController } from './api/booking-quotes.controller.js';
import { BookingsController } from './api/bookings.controller.js';
import { PublicQuotesController } from './api/public-quotes.controller.js';
import { BookingConfirmations } from './application/booking-confirmations.js';
import { BookingHolds } from './application/booking-holds.service.js';
import { BookingQuotes } from './application/booking-quotes.service.js';
import { BookingSteps } from './application/booking-steps.js';
import { BookingsService } from './application/bookings.service.js';
import { CalendarService } from './application/calendar.service.js';
import { LapseHoldsProcessor, LAPSE_HOLDS_QUEUE } from './application/lapse-holds.processor.js';
import { NothingPaidYet, PaidSoFar } from './application/paid-so-far.js';
import { QuoteAcceptance } from './application/quote-acceptance.service.js';
import { VenueTexts } from './application/venue-texts.js';
import { LoggedWaitlistNotices, WaitlistNotices } from './application/waitlist-notices.js';
import { BookingNotesRepository } from './infrastructure/booking-notes.repository.js';
import { BookingQuotesRepository } from './infrastructure/booking-quotes.repository.js';
import { BookingsRepository } from './infrastructure/bookings.repository.js';
import { HallBlocksRepository } from './infrastructure/hall-blocks.repository.js';
import { StandingBookingsModule } from './infrastructure/standing-bookings.js';

/**
 * What both apps share: the steps, holds and confirmation, and the repositories, with the waitlist's
 * message and what a family has paid still to wire to palace-money's seams.
 */
const CORE = [
  BookingConfirmations,
  BookingHolds,
  BookingNotesRepository,
  BookingQuotesRepository,
  BookingSteps,
  BookingsRepository,
  HallBlocksRepository,
  { provide: WaitlistNotices, useClass: LoggedWaitlistNotices },
  { provide: PaidSoFar, useClass: NothingPaidYet },
];

/**
 * A venue's bookings (doc 22, P1d onwards): enquiries, holds, the waitlist, appointments and the
 * calendar. New beside ticketing (decision 662); it reads a venue's halls, shifts and terms
 * through `VenueReads`, saait days through `SaaitDates`, and owns `booking`, `hall_block`, `waitlist_entry` and
 * `booking_appointment`.
 */
@Module({
  imports: [
    MessagingModule,
    OrganizationsModule,
    PlatformSettingsModule,
    VenueReadsModule,
    StandingBookingsModule,
  ],
  controllers: [BookingsController, BookingQuotesController, PublicQuotesController],
  providers: [
    ...CORE,
    BookingQuotes,
    BookingsService,
    CalendarService,
    QuoteAcceptance,
    VenueTexts,
  ],
  exports: [BookingConfirmations, BookingHolds],
})
export class BookingsModule {}

/** The sweep that lapses holds past their time and completes bookings that are over. */
@Module({
  imports: [VenueReadsModule, BullModule.registerQueue({ name: LAPSE_HOLDS_QUEUE })],
  providers: [...CORE, LapseHoldsProcessor],
})
export class BookingsWorkerModule {}
