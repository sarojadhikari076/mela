import type {
  BookingTerms,
  BookingView,
  MenuPackageView,
  QuoteInput,
  Slot,
  VenueAddOnView,
} from '@mela/contracts';
import { bikramSambatOfDate } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationsService } from '../../organizations/index.js';
import { SaaitDates, type SaaitDays } from '../../platform-settings/index.js';
import { priceQuote, VenueReads, type PricedQuote, type QuoteParts } from '../../venues/index.js';
import { advanceDue } from '../domain/advance.js';
import {
  BookingStatusConflictError,
  BookingTermsMissingError,
  QuoteAlreadyAcceptedError,
  QuoteItemNotFoundError,
  QuoteNotAgreedError,
  QuoteNotOpenError,
  SaaitDatesUnknownError,
  SlotNotFoundError,
} from '../domain/booking-errors.js';
import {
  BookingQuotesRepository,
  type QuoteRecord,
} from '../infrastructure/booking-quotes.repository.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';

import { BookingSteps } from './booking-steps.js';
import { VenueTexts } from './venue-texts.js';

/** How soon the family's quote link can be texted again (decision 738). */
const QUOTE_RETEXT_GAP_MS = 10 * 60_000;

/**
 * What a quote is priced with from outside the venue's own tables: the organisation's currency
 * and VAT, and whether the slot's day is saait. Read before the booking is locked, because these
 * aren't tenant tables and can't be read through the booking's transaction, and a read on a second
 * connection under the lock can leave a full pool waiting on itself. Its day is checked against
 * the locked booking's, so a move in between is refused rather than priced on the wrong day.
 */
export type QuoteContext = {
  date: string;
  currency: string;
  vatRateBp: number;
  saait: SaaitDays;
};

/** A quote to price for `slot` and make the open one, on `terms`. */
type PriceArgs = {
  bookingId: string;
  slot: Slot;
  input: QuoteInput;
  terms: BookingTerms;
  context: QuoteContext | null;
};

/**
 * A booking's quote (doc 22, P1e; decisions 699 to 703): priced from the venue's card by
 * `priceQuote` (decision 677) for the booking's own hall, shift and day, with the day's peak rule
 * and its VAT inside, and the terms' advance on top of it. A new quote replaces the open one; one
 * the family has accepted stands. The link is texted, or shared by the manager from a phone.
 */
@Injectable()
export class BookingQuotes {
  constructor(
    private readonly steps: BookingSteps,
    private readonly quotes: BookingQuotesRepository,
    private readonly bookings: BookingsRepository,
    private readonly venue: VenueReads,
    private readonly saait: SaaitDates,
    private readonly organizations: OrganizationsService,
    private readonly texts: VenueTexts,
    private readonly clock: Clock,
  ) {}

  async quote(id: string, input: QuoteInput): Promise<BookingView> {
    const { slot } = await this.steps.get(id);
    const context = slot ? await this.contextFor(slot.date) : null;

    return this.steps.step(id, 'quote', async (transaction, booking) => {
      const terms = await this.venue.terms(transaction);

      if (!terms) {
        throw new BookingTermsMissingError();
      }

      await this.priceIn(transaction, {
        bookingId: booking.id,
        slot: this.openSlotOf(booking),
        input,
        terms,
        context,
      });

      return 'quoted';
    });
  }

  /** Read before the booking is locked; see `QuoteContext`. */
  async contextFor(date: string): Promise<QuoteContext> {
    const [organization, vat, saait] = await Promise.all([
      this.organizations.current(),
      this.organizations.vatSettings(),
      this.saait.between(date, date),
    ]);

    return { date, currency: organization.currency, vatRateBp: vat.vatRateBp, saait };
  }

  /**
   * A new quote for a booking the family agreed, for a change to it (P1g, decision 708): the
   * agreed choices with `change` applied, priced for `slot` on the terms they agreed. The total, or
   * null when it prices the same as the agreed quote and nothing needs agreeing again.
   */
  async requoteIn(
    transaction: TenantTransaction,
    bookingId: string,
    slot: Slot,
    change: Partial<QuoteInput>,
    context: QuoteContext | null,
  ): Promise<number | null> {
    const agreed = await this.quotes.agreed(transaction, bookingId);

    if (!agreed) {
      throw new QuoteNotAgreedError();
    }

    const input = { ...agreed.input, ...change };
    const priced = priceQuote(await this.partsFor(transaction, slot, input, context));

    // Any quote still open was for an earlier change, priced for another slot or count.
    await this.quotes.closeOpen(transaction, bookingId, this.clock.now());

    if (isSameQuote(agreed, input, priced)) {
      return null;
    }

    return this.priceIn(transaction, { bookingId, slot, input, terms: agreed.terms, context });
  }

  /** Prices `input` for `slot` and makes it the open quote, replacing any. Its total. */
  private async priceIn(
    transaction: TenantTransaction,
    { bookingId, slot, input, terms, context }: PriceArgs,
  ): Promise<number> {
    const parts = await this.partsFor(transaction, slot, input, context);
    const priced = priceQuote(parts);

    await this.bookings.takeCurrency(transaction, bookingId, parts.currency);
    await this.quotes.replace(
      transaction,
      {
        bookingId,
        input,
        lines: priced.lines,
        plates: priced.plates,
        minimumPlates: priced.minimumPlates,
        hallIncluded: priced.hallIncluded,
        peakName: priced.peak?.name ?? null,
        totalMinor: priced.totalMinor,
        vatMinor: priced.vatMinor,
        vatRateBp: parts.vatRateBp,
        advanceMinor: advanceDue(priced.totalMinor, terms.advanceBp),
        currency: parts.currency,
        terms,
      },
      this.clock.now(),
    );

    return priced.totalMinor;
  }

  /**
   * Texts the family the link to the open quote, at the number on the booking. Read and checked
   * first, sent with no lock held, so a slow gateway never holds the booking; then recorded as a
   * step, which checks again that the quote is still the open one.
   */
  async text(id: string): Promise<BookingView> {
    const booking = await this.steps.get(id);
    const quote = booking.quote;

    if (!['HELD', 'CONFIRMED'].includes(booking.status) || !quote || quote.acceptedAt) {
      throw new QuoteNotOpenError();
    }

    if (!booking.phone) {
      throw new PhoneNotTextableError();
    }

    const organization = await this.organizations.current();

    await this.texts.assertMayText(organization.id, booking.phone);
    await this.texts.send({
      organizationId: organization.id,
      bookingId: booking.id,
      purpose: 'QUOTE',
      // Again on a later press, but at most once in ten minutes, however often it is pressed.
      key: `quote:${quote.id}:${String(Math.floor(this.clock.now().getTime() / QUOTE_RETEXT_GAP_MS))}`,
      to: booking.phone,
      text: quoteSms(organization.name, quote.link),
      tag: 'booking-quote',
    });

    return this.steps.step(id, 'change', async (transaction) => {
      await this.quotes.markTexted(transaction, quote.id, this.clock.now());

      return 'texted';
    });
  }

  /** A quote is for a held hall, and only until the family accepts one. */
  private openSlotOf(booking: LockedBooking): Slot {
    if (booking.advanceMinor !== null) {
      throw new QuoteAlreadyAcceptedError();
    }

    if (!booking.slot) {
      throw new SlotNotFoundError();
    }

    return booking.slot;
  }

  /**
   * Everything `priceQuote` needs, found on this venue's card, or refused when it isn't there,
   * with the currency it is priced in.
   */
  private async partsFor(
    transaction: TenantTransaction,
    slot: Slot,
    input: QuoteInput,
    context: QuoteContext | null,
  ): Promise<QuoteParts & { currency: string }> {
    // The booking moved after the context was read: priced on that day it would be wrong.
    if (context?.date !== slot.date) {
      throw new BookingStatusConflictError();
    }

    const { saait } = context;
    const [halls, packages, addOns, peakPrices] = await Promise.all([
      this.venue.hallsInUse(transaction),
      this.venue.packages(transaction),
      this.venue.addOns(transaction),
      this.venue.peakPrices(transaction),
    ]);
    const hall = halls.find(({ id }) => id === slot.hallId);

    if (!hall) {
      throw new SlotNotFoundError();
    }

    const { menuPackage, chosen } = itemsOf(input, packages, addOns);

    // A saait price on a day nobody can say is saait or not would be a guess either way.
    if (!saait.known && peakPrices.some(({ appliesTo }) => appliesTo === 'SAAIT_DATES')) {
      throw new SaaitDatesUnknownError();
    }

    return {
      currency: context.currency,
      vatRateBp: context.vatRateBp,
      hallName: hall.name,
      rentMinor: hall.rents.find(({ shiftId }) => shiftId === slot.shiftId)?.amountMinor ?? null,
      menuPackage,
      addOns: chosen,
      peakPrices,
      day: {
        bsMonth: bikramSambatOfDate(slot.date)?.month ?? 0,
        isSaait: (saait.days.get(slot.date)?.length ?? 0) > 0,
      },
      plates: input.plates,
      discountMinor: input.discountMinor,
    };
  }
}

/**
 * Whether a change prices exactly as the family agreed: the same choices and the same lines,
 * totals and VAT, so the agreed quote still says what they will pay (decision 709).
 */
function isSameQuote(agreed: QuoteRecord, input: QuoteInput, priced: PricedQuote): boolean {
  return (
    agreed.input.plates === input.plates &&
    agreed.totalMinor === priced.totalMinor &&
    agreed.vatMinor === priced.vatMinor &&
    JSON.stringify(agreed.lines) === JSON.stringify(priced.lines)
  );
}

/** The card's package and add-ons the input names, or refused when one isn't on this card. */
function itemsOf(
  input: QuoteInput,
  packages: readonly MenuPackageView[],
  addOns: readonly VenueAddOnView[],
) {
  const menuPackage = input.packageId ? packages.find(({ id }) => id === input.packageId) : null;
  const chosen = input.addOns.flatMap(({ id, quantity }) => {
    const addOn = addOns.find((item) => item.id === id);

    return addOn ? [{ addOn, quantity }] : [];
  });

  if (menuPackage === undefined || chosen.length !== input.addOns.length) {
    throw new QuoteItemNotFoundError();
  }

  return { menuPackage, chosen };
}

/** Nepali first, since the family reads it; the link opens the page in Nepali too. */
function quoteSms(venueName: string, link: string): string {
  return `${venueName}: तपाईंको बुकिङको कोटेसन यहाँ हेर्नुहोस्, र स्वीकार गर्नुहोस्। Your quote: ${link}`;
}
