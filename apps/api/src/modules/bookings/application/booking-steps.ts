import type { BookingView, QuoteView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { writeOutboxEventIn } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { BookingNotFoundError, BookingStatusConflictError } from '../domain/booking-errors.js';
import { mayTake, type BookingStep } from '../domain/booking-status.js';
import { BOOKING_CHANGED_TOPIC } from '../domain/booking-topics.js';
import { signQuote } from '../domain/quote-token.js';
import { BookingAgreementsRepository } from '../infrastructure/booking-agreements.repository.js';
import {
  BookingQuotesRepository,
  type QuoteRecord,
} from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';

/** What each step writes to the audit log's `change`, which the dashboard's labels read. */
export type BookingChange =
  | 'logged'
  | 'held'
  | 'moved'
  | 'released'
  | 'lapsed'
  | 'waitlisted'
  | 'cancelled'
  | 'completed'
  | 'quoted'
  | 'texted'
  | 'accepted'
  | 'acceptedInPerson'
  | 'confirmed'
  | 'movedRequoted'
  | 'guaranteeChanged'
  | 'cancelledByTerms'
  | 'changed';

/** The steps that can change a family's function, which `hosts` follows (decision 934). */
const FUNCTION_CHANGES: ReadonlySet<BookingChange> = new Set([
  'confirmed',
  'moved',
  'movedRequoted',
  'changed',
  'cancelled',
  'cancelledByTerms',
]);

/**
 * How every step on a booking runs (decision 696): the booking locked, its state checked, the
 * write and one `BOOKING_CHANGED` entry in one transaction, and the booking read back whole, with
 * its current quote and the link the family opens it by.
 */
@Injectable()
export class BookingSteps {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly bookings: BookingsRepository,
    private readonly quotes: BookingQuotesRepository,
    private readonly agreements: BookingAgreementsRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly env: EnvService,
  ) {}

  /** A null change is a note, such as an appointment, rather than a step the audit log records. */
  step(
    id: string,
    step: BookingStep,
    write: (
      transaction: TenantTransaction,
      booking: LockedBooking,
    ) => Promise<BookingChange | null>,
  ): Promise<BookingView> {
    return this.prisma.client.$transaction(async (transaction) => {
      const booking = await this.bookings.lock(transaction, id);

      if (!booking) {
        throw new BookingNotFoundError();
      }

      if (!mayTake(step, booking.status)) {
        throw new BookingStatusConflictError();
      }

      const change = await write(transaction, booking);

      if (change) {
        await this.record(transaction, booking, change);
      }

      return this.viewIn(transaction, id);
    });
  }

  async record(
    transaction: TenantTransaction,
    booking: Pick<LockedBooking, 'id' | 'familyName'>,
    change: BookingChange,
  ): Promise<void> {
    await this.audit.record(transaction, {
      organizationId: this.tenant.organizationId,
      action: 'BOOKING_CHANGED',
      targetId: booking.id,
      targetLabel: booking.familyName,
      after: { change },
    });

    // In the step's own transaction, so a change that rolls back tells nobody (decision 934).
    if (FUNCTION_CHANGES.has(change)) {
      await writeOutboxEventIn(transaction, BOOKING_CHANGED_TOPIC, {
        organizationId: this.tenant.organizationId,
        bookingId: booking.id,
        change,
      });
    }
  }

  get(id: string): Promise<BookingView> {
    return this.viewIn(undefined, id);
  }

  async viewIn(transaction: TenantTransaction | undefined, id: string): Promise<BookingView> {
    // One after the other: inside a transaction, which runs one query at a time.
    const view = await this.bookings.view(id, transaction);
    const quote = await this.quotes.current(id, transaction);
    const cancellation = await this.agreements.cancellationOf(id, transaction);

    if (!view) {
      throw new BookingNotFoundError();
    }

    return { ...view, quote: quote && this.quoteView(quote), cancellation };
  }

  /** The storefront page the family opens, in Nepali, the token in its fragment (decision 701). */
  linkOf(quoteId: string): string {
    const token = signQuote(quoteId, this.env.get('TICKET_SIGNING_SECRET'));

    return `${this.env.get('WEB_URL')}/ne/q/${quoteId}#${token}`;
  }

  quoteView(quote: QuoteRecord): QuoteView {
    return {
      id: quote.id,
      input: quote.input,
      lines: quote.lines,
      plates: quote.plates,
      minimumPlates: quote.minimumPlates,
      hallIncluded: quote.hallIncluded,
      peakName: quote.peakName,
      totalMinor: quote.totalMinor,
      vatMinor: quote.vatMinor,
      vatRateBp: quote.vatRateBp,
      advanceMinor: quote.advanceMinor,
      currency: quote.currency,
      createdAt: quote.createdAt.toISOString(),
      textedAt: quote.textedAt?.toISOString() ?? null,
      acceptedAt: quote.acceptedAt?.toISOString() ?? null,
      acceptedInPerson: quote.acceptedInPerson,
      link: this.linkOf(quote.id),
    };
  }
}
