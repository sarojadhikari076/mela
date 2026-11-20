import type {
  BookingMoney,
  BookingStatus,
  FamilyBookingSummary,
  FamilyMoney,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';

import { VenueReads } from '../../venues/index.js';
import {
  FamilyBookingsRepository,
  type BookingAt,
  type FamilyBookingRow,
} from '../infrastructure/family-bookings.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

import { BookingMoneyReads } from './booking-money-reads.service.js';

/** The function as the family reads it, before `hosts` says who the reader is. */
export type FamilyBookingFacts = Omit<FamilyBookingSummary, 'access'> & {
  /** Whose number the venue took down: the host's, which `hosts` compares a proved number to. */
  familyPhone: string | null;
  plates: number | null;
  /**
   * The final count's days before the function (decision 706): from the terms the family agreed,
   * or the venue's terms as they stand before any is agreed; null when the venue has none.
   */
  guaranteeDays: number | null;
  cancellation: FamilyMoney['cancellation'];
  /** The venue's currency, which the booking is paid and the family's ledger kept in (P2d). */
  currency: string;
};

export type { BookingAt };

/**
 * What `hosts` reads of a booking, and nothing more (decision 921): exported by `bookings` in a
 * module with no routes, as `VenueReads` is for `venues` (decision 690). Finding a number's
 * bookings reads across venues; everything else runs in the venue's context, which the caller
 * enters. It writes nothing.
 */
@Injectable()
export class FamilyBookings {
  constructor(
    private readonly bookings: FamilyBookingsRepository,
    private readonly moneyReads: BookingMoneyReads,
    private readonly venue: VenueReads,
    private readonly names: ReceiptNamesRepository,
    private readonly tenant: TenantContext,
  ) {}

  /** Across venues: the bookings whose own number is `phone`, in the statuses asked for. */
  hostedBy(phone: string, statuses: readonly BookingStatus[]): Promise<BookingAt[]> {
    return this.bookings.hostedBy(phone, statuses);
  }

  /** Across venues: which of these bookings are in the statuses asked for, and where. */
  standing(ids: readonly string[], statuses: readonly BookingStatus[]): Promise<BookingAt[]> {
    return this.bookings.standing(ids, statuses);
  }

  /** Across venues: the venue a booking is at, or null. */
  venueOf(bookingId: string): Promise<string | null> {
    return this.bookings.venueOf(bookingId);
  }

  /** In the venue's context: the function, or null for a booking it doesn't have. */
  async facts(bookingId: string): Promise<FamilyBookingFacts | null> {
    const row = await this.bookings.row(bookingId);

    if (!row) {
      return null;
    }

    const [halls, shifts, venue, terms] = await Promise.all([
      this.venue.hallsInUse(),
      this.venue.shiftsInUse(),
      this.names.venue(this.tenant.organizationId),
      row.guaranteeDays === null ? this.venue.terms() : null,
    ]);

    return {
      id: row.id,
      venueName: venue.name,
      familyName: row.familyName,
      familyPhone: row.familyPhone,
      occasion: row.occasion,
      status: row.status,
      date: row.date,
      ...placeOf(row, halls, shifts),
      plates: row.plates,
      guaranteeDays: row.guaranteeDays ?? terms?.guaranteeDays ?? null,
      cancellation: row.cancellation,
      currency: venue.currency,
    };
  }

  /**
   * In the venue's context: the money as the family reads it. What was agreed, what was seen to
   * arrive with each receipt, what is waiting to be seen, and what falls due when; never who took
   * the money or why a payment was voided, which are the venue's own accounts.
   */
  async money(facts: FamilyBookingFacts): Promise<FamilyMoney> {
    return familyMoneyOf(await this.moneyReads.money(facts.id), facts.cancellation);
  }
}

type Named = { id: string; name: string };
type Timed = Named & { startMinute: number; endMinute: number };

/** The hall and shift by name, with the shift's times, or nulls for a slot not yet held. */
function placeOf(
  { hallId, shiftId }: Pick<FamilyBookingRow, 'hallId' | 'shiftId'>,
  halls: readonly Named[],
  shifts: readonly Timed[],
) {
  const shift = shifts.find(({ id }) => id === shiftId);

  return {
    hallName: halls.find(({ id }) => id === hallId)?.name ?? null,
    shiftName: shift?.name ?? null,
    startMinute: shift?.startMinute ?? null,
    endMinute: shift?.endMinute ?? null,
  };
}

/** The venue's view of a booking's money, cut down to the family's. */
function familyMoneyOf(
  money: BookingMoney,
  cancellation: FamilyMoney['cancellation'],
): FamilyMoney {
  return {
    currency: money.currency,
    totalMinor: money.totalMinor,
    paidMinor: money.paidMinor,
    dueMinor: money.dueMinor,
    overdueMinor: money.overdueMinor,
    waitingMinor: money.waitingMinor,
    instalments: money.instalments.map(
      ({ stage, dueOn, payer, amountMinor, paidMinor, dueMinor, overdue }) => ({
        stage,
        dueOn,
        payer,
        amountMinor,
        paidMinor,
        dueMinor,
        overdue,
      }),
    ),
    receipts: money.payments.flatMap(({ receipt, amountMinor, method, payer }) =>
      receipt
        ? [
            {
              id: receipt.id,
              number: receipt.number,
              amountMinor,
              method,
              payer,
              issuedAt: receipt.issuedAt,
              voided: receipt.voided,
              link: receipt.link,
            },
          ]
        : [],
    ),
    cancellation,
  };
}
