import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { PlatformSettingsModule } from '../platform-settings/index.js';
import { VenueReadsModule } from '../venues/index.js';

import { BookingsController } from './api/bookings.controller.js';
import { BookingHolds } from './application/booking-holds.service.js';
import { BookingsService } from './application/bookings.service.js';
import { CalendarService } from './application/calendar.service.js';
import { LapseHoldsProcessor, LAPSE_HOLDS_QUEUE } from './application/lapse-holds.processor.js';
import { LoggedWaitlistNotices, WaitlistNotices } from './application/waitlist-notices.js';
import { BookingNotesRepository } from './infrastructure/booking-notes.repository.js';
import { BookingsRepository } from './infrastructure/bookings.repository.js';
import { HallBlocksRepository } from './infrastructure/hall-blocks.repository.js';
import { StandingBookingsModule } from './infrastructure/standing-bookings.js';

/** What both apps share: the hold steps and the repositories, with the waitlist's message to wire. */
const CORE = [
  BookingHolds,
  BookingNotesRepository,
  BookingsRepository,
  HallBlocksRepository,
  { provide: WaitlistNotices, useClass: LoggedWaitlistNotices },
];

/**
 * A venue's bookings (doc 22, P1d onwards): enquiries, holds, the waitlist, appointments and the
 * calendar. New beside ticketing (decision 662); it reads a venue's halls, shifts and terms
 * through `VenueReads`, saait days through `SaaitDates`, and owns `booking`, `hall_block`, `waitlist_entry` and
 * `booking_appointment`.
 */
@Module({
  imports: [PlatformSettingsModule, VenueReadsModule, StandingBookingsModule],
  controllers: [BookingsController],
  providers: [...CORE, BookingsService, CalendarService],
  exports: [BookingHolds],
})
export class BookingsModule {}

/** The sweep that lapses holds past their time and completes bookings that are over. */
@Module({
  imports: [VenueReadsModule, BullModule.registerQueue({ name: LAPSE_HOLDS_QUEUE })],
  providers: [...CORE, LapseHoldsProcessor],
})
export class BookingsWorkerModule {}
