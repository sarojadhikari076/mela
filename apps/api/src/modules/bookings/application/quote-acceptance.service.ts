import { timingSafeEqual } from 'node:crypto';

import type { BookingView, PublicQuote, Slot } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { SmsUnavailableError } from '#core/sms/sms-errors.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { CodeAllowance } from '../../messaging/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { VenueReads } from '../../venues/index.js';
import {
  QuoteCodeLimitError,
  QuoteCodeNotValidError,
  QuoteNoPhoneError,
  QuoteNotFoundError,
  QuoteNotOpenError,
} from '../domain/booking-errors.js';
import {
  hashQuoteCode,
  newQuoteCode,
  QUOTE_CODE_GAP_MS,
  QUOTE_CODE_TTL_MS,
} from '../domain/quote-code.js';
import { verifyQuote } from '../domain/quote-token.js';
import { stillStands } from '../domain/slots.js';
import {
  BookingQuotesRepository,
  type QuoteRecord,
} from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';

import { BookingConfirmations } from './booking-confirmations.js';
import { BookingSteps } from './booking-steps.js';
import { ScheduleFollowsAgreement } from './instalment-redraw.service.js';
import { VenueTexts } from './venue-texts.js';

/** How many of the number's last digits the page shows, so the family knows which phone to check. */
const PHONE_ENDING = 3;

/** A held booking takes a quote while its hold stands; a confirmed one takes one for a change. */
const OPEN: ReadonlySet<string> = new Set(['HELD', 'CONFIRMED']);

/**
 * The family's side of a quote (doc 22, P1e; decisions 701 to 703): the link opens it, in Nepali,
 * with no account. Accepting is proved by a code texted to the number on the booking, by the rules
 * of the phone proof (decisions 447 to 455), and leaves the booking HELD with the quote and the
 * terms copied onto it. If what is paid already covers the advance, it is confirmed at once.
 */
@Injectable()
export class QuoteAcceptance {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly quotes: BookingQuotesRepository,
    private readonly bookings: BookingsRepository,
    private readonly steps: BookingSteps,
    private readonly confirmations: BookingConfirmations,
    private readonly schedule: ScheduleFollowsAgreement,
    private readonly venue: VenueReads,
    private readonly organizations: OrganizationsService,
    private readonly texts: VenueTexts,
    private readonly allowance: CodeAllowance,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  private get secret(): string {
    return this.env.get('TICKET_SIGNING_SECRET');
  }

  view(id: string, token: string | undefined): Promise<PublicQuote> {
    return this.open(id, token, (quote) => this.publicOf(quote));
  }

  /**
   * Texts a code to the number on the booking. Everything that costs nothing is checked first (the
   * quote is open, the venue may text, the quote has codes left and a minute has passed), so a
   * refusal never spends the number's hourly allowance (decision 703).
   */
  requestCode(id: string, token: string | undefined): Promise<PublicQuote> {
    return this.open(id, token, async (quote) => {
      const view = await this.publicOf(quote);
      const phone = await this.prisma.client.$transaction((transaction) =>
        this.quotes.phoneFor(transaction, quote.bookingId),
      );
      const now = this.clock.now();
      const lastSentBefore = new Date(now.getTime() - QUOTE_CODE_GAP_MS);

      if (view.status !== 'OPEN') {
        throw new QuoteNotOpenError();
      }

      if (!phone) {
        throw new QuoteNoPhoneError();
      }

      await this.texts.assertMayText(this.tenant.organizationId, phone);

      if (!(await this.quotes.mayAskCode(quote.id, lastSentBefore))) {
        throw new QuoteCodeLimitError();
      }

      const allowed = await this.allowance.take(phone);

      if (allowed !== 'ALLOWED') {
        throw allowed === 'DAILY_LIMIT' ? new SmsUnavailableError() : new QuoteCodeLimitError();
      }

      const code = newQuoteCode();
      const saved = await this.prisma.client.$transaction((transaction) =>
        this.quotes.saveCode(transaction, quote.id, {
          codeHash: hashQuoteCode(this.secret, { quoteId: quote.id, phone, code }),
          now,
          expiresAt: new Date(now.getTime() + QUOTE_CODE_TTL_MS),
          lastSentBefore,
        }),
      );

      if (!saved) {
        throw new QuoteCodeLimitError();
      }

      await this.texts.send({
        organizationId: this.tenant.organizationId,
        bookingId: quote.bookingId,
        purpose: 'QUOTE_CODE',
        key: `quote-code:${quote.id}:${String(now.getTime())}`,
        to: phone,
        text: `${code} is your Mela code to accept ${view.venueName}'s quote. ${view.venueName} को कोटेसन स्वीकार गर्न यो कोड प्रयोग गर्नुहोस्।`,
        tag: 'booking-quote-code',
      });

      return view;
    });
  }

  /**
   * The code is spent before it is compared, in a transaction of its own, so a wrong guess counts
   * whatever happens next. Then, in one transaction under the booking's lock: the quote accepted,
   * the booking's copy of it and of the terms, the number proved, and the confirmation if earned.
   */
  accept(id: string, token: string | undefined, code: string): Promise<PublicQuote> {
    return this.open(id, token, async (quote) => {
      // A second tap, or a second tab, after it went through: the answer is the accepted quote.
      if (quote.acceptedAt) {
        return this.publicOf(quote);
      }

      const now = this.clock.now();
      const [expected, phone] = await this.prisma.client.$transaction(async (transaction) => [
        await this.quotes.spendAttempt(transaction, quote.id, now),
        await this.quotes.phoneFor(transaction, quote.bookingId),
      ]);
      const actual = phone && hashQuoteCode(this.secret, { quoteId: quote.id, phone, code });

      if (!expected || !actual || !sameText(expected, actual)) {
        throw new QuoteCodeNotValidError();
      }

      await this.prisma.client.$transaction(async (transaction) => {
        const booking = await this.bookings.lock(transaction, quote.bookingId);
        // A hold past its time is free for anyone, even before the sweep reaches it. A confirmed
        // booking takes a quote for a change to it, a new date or plate count (decision 708).
        const isOpen = booking !== null && OPEN.has(booking.status) && stillStands(booking, now);

        if (!booking || !isOpen || !(await this.quotes.accept(transaction, quote.id, now))) {
          throw new QuoteNotOpenError();
        }

        await this.bookings.update(transaction, booking.id, {
          quote: snapshotOf(quote),
          terms: quote.terms,
          totalMinor: quote.totalMinor,
          advanceMinor: quote.advanceMinor,
          quoteAcceptedAt: now,
          phoneVerifiedAt: now,
        });
        // An agreed change's new total redraws the payment schedule (decision 728).
        await this.schedule.redrawIn(transaction, booking.id);
        // The family accepts by the code on their phone; nobody on the venue's side did this.
        this.audit.enter({ ...SYSTEM_ACTOR, name: booking.familyName, email: 'SMS code' });
        await this.steps.record(transaction, booking, 'accepted');
        await this.confirmations.confirmIfAdvanceCovered(transaction, booking.id, 0);
      });

      return this.publicOf((await this.quotes.byId(quote.id)) ?? quote);
    });
  }

  /**
   * The venue's staff record that the family agreed in person, on paper or by word: for a family
   * with no number Mela can text, or while SMS is off (decision 736). The same writes as `accept`,
   * under the booking's lock, except that no number is proved, and the audit log names who did it.
   */
  acceptInPerson(bookingId: string): Promise<BookingView> {
    return this.steps.step(bookingId, 'change', async (transaction, booking) => {
      const now = this.clock.now();
      const quote = await this.quotes.current(booking.id, transaction);
      const isOpen = OPEN.has(booking.status) && stillStands(booking, now);

      if (
        !quote ||
        quote.acceptedAt ||
        !isOpen ||
        !(await this.quotes.accept(transaction, quote.id, now, { inPerson: true }))
      ) {
        throw new QuoteNotOpenError();
      }

      await this.bookings.update(transaction, booking.id, {
        quote: snapshotOf(quote),
        terms: quote.terms,
        totalMinor: quote.totalMinor,
        advanceMinor: quote.advanceMinor,
        quoteAcceptedAt: now,
      });
      await this.schedule.redrawIn(transaction, booking.id);
      // Recorded before the confirmation it may earn, so the log reads in the order it happened.
      await this.steps.record(transaction, booking, 'acceptedInPerson');
      await this.confirmations.confirmIfAdvanceCovered(transaction, booking.id, 0);

      return null;
    });
  }

  /** The token is checked before the database is asked, so an id alone reaches nothing. */
  private async open<Result>(
    id: string,
    token: string | undefined,
    work: (quote: QuoteRecord) => Promise<Result>,
  ): Promise<Result> {
    const isSigned = token !== undefined && verifyQuote(id, token, this.secret);
    const organizationId = isSigned ? await this.quotes.venueOf(id) : null;

    if (!organizationId) {
      throw new QuoteNotFoundError();
    }

    return this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const quote = await this.quotes.byId(id);

      if (!quote) {
        throw new QuoteNotFoundError();
      }

      return work(quote);
    });
  }

  private async publicOf(quote: QuoteRecord): Promise<PublicQuote> {
    const [booking, organization] = await Promise.all([
      this.bookings.view(quote.bookingId),
      this.organizations.current(),
    ]);

    if (!booking?.slot) {
      throw new QuoteNotFoundError();
    }

    return {
      id: quote.id,
      venueName: organization.name,
      familyName: booking.familyName,
      occasion: booking.occasion,
      ...(await this.placeOf(booking.slot)),
      date: booking.slot.date,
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
      terms: quote.terms,
      status: statusOf(quote, booking.status),
      acceptedAt: quote.acceptedAt?.toISOString() ?? null,
      phoneEnding: booking.phone?.slice(-PHONE_ENDING) ?? null,
    };
  }

  /** The hall's and shift's names and the shift's times, as the family reads them. */
  private async placeOf({ hallId, shiftId }: Slot) {
    const [halls, shifts] = await Promise.all([this.venue.hallsInUse(), this.venue.shiftsInUse()]);
    const shift = shifts.find(({ id }) => id === shiftId);

    return {
      hallName: halls.find(({ id }) => id === hallId)?.name ?? '',
      shiftName: shift?.name ?? '',
      startMinute: shift?.startMinute ?? 0,
      endMinute: shift?.endMinute ?? 0,
    };
  }
}

function statusOf(quote: QuoteRecord, bookingStatus: string): PublicQuote['status'] {
  if (quote.acceptedAt) {
    return 'ACCEPTED';
  }

  if (quote.replacedAt) {
    return 'REPLACED';
  }

  return bookingStatus === 'HELD' || bookingStatus === 'CONFIRMED' ? 'OPEN' : 'CLOSED';
}

/** The quote as the family accepted it, which the booking keeps whatever the card says later. */
function snapshotOf(quote: QuoteRecord) {
  const { lines, plates, minimumPlates, hallIncluded, peakName, totalMinor, vatMinor } = quote;

  return {
    quoteId: quote.id,
    lines,
    plates,
    minimumPlates,
    hallIncluded,
    peakName,
    totalMinor,
    vatMinor,
    vatRateBp: quote.vatRateBp,
    advanceMinor: quote.advanceMinor,
    currency: quote.currency,
  };
}

const sameText = (first: string, second: string) => {
  const a = Buffer.from(first);
  const b = Buffer.from(second);

  return a.length === b.length && timingSafeEqual(a, b);
};
