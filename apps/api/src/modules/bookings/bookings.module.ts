import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { InvoicesWorkerModule } from '../invoices/index.js';
import { MessagingModule } from '../messaging/index.js';
import { OrganizationsModule } from '../organizations/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { VenueReadsModule } from '../venues/index.js';

import { BookingPaymentsController } from './api/booking-payments.controller.js';
import { BookingQuotesController } from './api/booking-quotes.controller.js';
import { BookingsController } from './api/bookings.controller.js';
import { ForwardBookController } from './api/forward-book.controller.js';
import { FunctionSheetsController } from './api/function-sheets.controller.js';
import { PublicQuotesController } from './api/public-quotes.controller.js';
import { ReceiptsController } from './api/receipts.controller.js';
import { BookingChanges } from './application/booking-changes.service.js';
import { BookingConfirmations } from './application/booking-confirmations.js';
import { BookingHolds } from './application/booking-holds.service.js';
import { BookingMoneyReads } from './application/booking-money-reads.service.js';
import { BookingPayments } from './application/booking-payments.service.js';
import { BookingQuotes } from './application/booking-quotes.service.js';
import { BookingSteps } from './application/booking-steps.js';
import { BookingsService } from './application/bookings.service.js';
import { CalendarService } from './application/calendar.service.js';
import { FamilyBookings } from './application/family-bookings.js';
import { ForwardBookService } from './application/forward-book.service.js';
import { FunctionSheets } from './application/function-sheets.service.js';
import { ScheduleFollowsAgreement } from './application/instalment-redraw.service.js';
import { LapseHoldsProcessor, LAPSE_HOLDS_QUEUE } from './application/lapse-holds.processor.js';
import {
  MORNING_PUSHES_QUEUE,
  MorningPushesProcessor,
} from './application/morning-pushes.processor.js';
import { MorningPushes } from './application/morning-pushes.service.js';
import { PaidSoFar } from './application/paid-so-far.js';
import { SeenPaymentsPaidSoFar } from './application/payment-paid-so-far.js';
import {
  PaymentRemindersProcessor,
  PAYMENT_REMINDERS_QUEUE,
} from './application/payment-reminders.processor.js';
import { PaymentReminders } from './application/payment-reminders.service.js';
import { QuoteAcceptance } from './application/quote-acceptance.service.js';
import { ReceiptLinks } from './application/receipt-links.js';
import { Receipts } from './application/receipts.service.js';
import { VenueTexts } from './application/venue-texts.js';
import {
  TextedWaitlistNotices,
  WaitlistNotices,
  WaitlistTexts,
  WaitlistTextsHandler,
} from './application/waitlist-notices.js';
import { BookingAgreementsRepository } from './infrastructure/booking-agreements.repository.js';
import { BookingListRepository } from './infrastructure/booking-list.repository.js';
import { BookingNotesRepository } from './infrastructure/booking-notes.repository.js';
import { BookingQuotesRepository } from './infrastructure/booking-quotes.repository.js';
import { BookingsRepository } from './infrastructure/bookings.repository.js';
import { FamilyBookingsRepository } from './infrastructure/family-bookings.repository.js';
import { ForwardBookRepository } from './infrastructure/forward-book.repository.js';
import { FunctionSheetsRepository } from './infrastructure/function-sheets.repository.js';
import { HallBlocksRepository } from './infrastructure/hall-blocks.repository.js';
import { InstalmentsRepository } from './infrastructure/instalments.repository.js';
import { MorningCountsRepository } from './infrastructure/morning-counts.repository.js';
import { PaymentsRepository } from './infrastructure/payments.repository.js';
import { ReceiptNamesRepository } from './infrastructure/receipt-names.repository.js';
import { ReceiptsRepository } from './infrastructure/receipts.repository.js';
import { StandingBookingsModule } from './infrastructure/standing-bookings.js';

/**
 * What both apps share: the steps, holds and confirmation, the repositories, the waitlist's text
 * (decision 727) and what a family has paid, which is money seen (725).
 */
const CORE = [
  BookingAgreementsRepository,
  BookingConfirmations,
  BookingHolds,
  BookingNotesRepository,
  BookingQuotesRepository,
  BookingSteps,
  BookingsRepository,
  HallBlocksRepository,
  { provide: WaitlistNotices, useClass: TextedWaitlistNotices },
  { provide: PaidSoFar, useClass: SeenPaymentsPaidSoFar },
];

/**
 * P1f's money (decisions 722 to 727): what both apps share, for receipts, reminders and the
 * waitlist's text. The reminders and the morning's pushes (1001) run in the worker, and are here
 * so a test can run one sweep.
 */
const MONEY = [
  InstalmentsRepository,
  MorningCountsRepository,
  MorningPushes,
  ScheduleFollowsAgreement,
  PaymentReminders,
  PaymentsRepository,
  ReceiptLinks,
  ReceiptNamesRepository,
  ReceiptsRepository,
  WaitlistTexts,
];

/**
 * A venue's bookings (doc 22, P1d onwards): enquiries, holds, the waitlist, appointments, the
 * calendar, quotes, money, the forward book and function sheets (decisions 679 and 680). New
 * beside ticketing (decision 662); it reads a venue's halls, shifts and terms through
 * `VenueReads`, saait days through `SaaitDates`, and owns its booking, quote and money tables.
 */
@Module({
  imports: [
    InvoicesWorkerModule,
    MessagingModule,
    OrganizationsModule,
    PlatformSettingsModule,
    VenueReadsModule,
    StandingBookingsModule,
  ],
  controllers: [
    BookingsController,
    BookingQuotesController,
    PublicQuotesController,
    BookingPaymentsController,
    ReceiptsController,
    ForwardBookController,
    FunctionSheetsController,
  ],
  providers: [
    ...CORE,
    ...MONEY,
    BookingChanges,
    BookingListRepository,
    BookingQuotes,
    BookingsService,
    CalendarService,
    ForwardBookService,
    ForwardBookRepository,
    FunctionSheets,
    FunctionSheetsRepository,
    QuoteAcceptance,
    VenueTexts,
    BookingPayments,
    BookingMoneyReads,
    Receipts,
  ],
  exports: [BookingConfirmations, BookingHolds],
})
export class BookingsModule {}

/**
 * The sweeps: lapsing holds past their time and completing bookings that are over, texting
 * families what falls due (decision 726) and when a slot they wait on frees (727), and the
 * morning's pushes to each venue's team (1001).
 */
@Module({
  imports: [
    MessagingModule,
    OutboxWorkerModule,
    VenueReadsModule,
    BullModule.registerQueue({ name: LAPSE_HOLDS_QUEUE }),
    BullModule.registerQueue({ name: PAYMENT_REMINDERS_QUEUE }),
    BullModule.registerQueue({ name: MORNING_PUSHES_QUEUE }),
  ],
  providers: [
    ...CORE,
    ...MONEY,
    LapseHoldsProcessor,
    MorningPushesProcessor,
    PaymentRemindersProcessor,
    WaitlistTextsHandler,
  ],
})
export class BookingsWorkerModule {}

/**
 * What the family pack reads of a booking (decision 921): `FamilyBookings`, with no routes, so
 * `hosts` can import it in the HTTP app and the worker alike, as `VenueReadsModule` is for venues.
 */
@Module({
  imports: [MessagingModule, VenueReadsModule],
  providers: [
    BookingMoneyReads,
    BookingsRepository,
    FamilyBookings,
    FamilyBookingsRepository,
    InstalmentsRepository,
    PaymentsRepository,
    ReceiptLinks,
    ReceiptNamesRepository,
  ],
  exports: [FamilyBookings],
})
export class FamilyBookingsModule {}
