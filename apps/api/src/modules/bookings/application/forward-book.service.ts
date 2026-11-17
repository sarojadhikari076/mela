import {
  FORWARD_BOOK_DAYS,
  FORWARD_BOOK_LIST_LIMIT,
  LAPSING_WITHIN_HOURS,
  type BookingSummary,
  type ForwardBook,
  type ForwardBookMoney,
  type HallView,
  type SaaitMonth,
  type ShiftView,
  toCurrencyCode,
} from '@mela/contracts';
import {
  addDays,
  bikramSambatMonthDays,
  bikramSambatOfDate,
  dateInNepal,
  isBikramSambatMonthKnown,
} from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { SaaitDates } from '../../platform-settings/index.js';
import { VenueReads } from '../../venues/index.js';
import { monthAfter, saaitTally, type BsMonth } from '../domain/forward-book.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';
import { ForwardBookRepository } from '../infrastructure/forward-book.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

import { BookingMoneyReads } from './booking-money-reads.service.js';

const MS_IN_AN_HOUR = 3_600_000;

type Layout = { halls: HallView[]; shifts: ShiftView[]; now: Date; today: string };

/**
 * A venue's home (doc 22, P1h; decision 679): what the next days hold, what needs a call, and how
 * much of this month's and next month's saait is sold. One read for a phone, every part of it
 * from the same moment.
 */
@Injectable()
export class ForwardBookService {
  constructor(
    private readonly book: ForwardBookRepository,
    private readonly bookings: BookingsRepository,
    private readonly venue: VenueReads,
    private readonly saait: SaaitDates,
    private readonly money: BookingMoneyReads,
    private readonly names: ReceiptNamesRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async read(): Promise<ForwardBook> {
    const now = this.clock.now();
    const today = dateInNepal(now);
    const weekEnd = addDays(today, FORWARD_BOOK_DAYS - 1);
    const [halls, shifts] = await Promise.all([this.venue.hallsInUse(), this.venue.shiftsInUse()]);
    const layout = { halls, shifts, now, today };
    const [functions, lapsing, enquiries, waitlist, saait, money] = await Promise.all([
      this.book.functions(today, weekEnd, now),
      this.book.lapsing(
        now,
        new Date(now.getTime() + LAPSING_WITHIN_HOURS * MS_IN_AN_HOUR),
        FORWARD_BOOK_LIST_LIMIT,
      ),
      this.book.enquiries(FORWARD_BOOK_LIST_LIMIT),
      this.book.waitlist(today, FORWARD_BOOK_LIST_LIMIT),
      Promise.all(monthsFrom(today).map((month) => this.saaitMonth(month, layout))),
      this.moneyFor(today, weekEnd),
    ]);

    return {
      today,
      weekEnd,
      halls: halls.map(({ id, name }) => ({ id, name })),
      shifts: shifts.map(({ id, name }) => ({ id, name })),
      functions: inSlotOrder(functions, halls, shifts),
      lapsing,
      enquiries,
      waitlist,
      saait,
      money,
    };
  }

  /** A month's saait days, and each hall and shift on them, as the calendar shows them. */
  private async saaitMonth(
    { year, month }: BsMonth,
    { halls, shifts, now, today }: Layout,
  ): Promise<SaaitMonth> {
    const days = bikramSambatMonthDays(year, month);
    const first = days[0] ?? today;
    const last = days.at(-1) ?? first;
    // A shift from the evening before can run past midnight into the month's first day.
    const [saait, occupants] = await Promise.all([
      this.saait.between(first, last),
      this.bookings.occupants(addDays(first, -1), last),
    ]);
    const saaitDays = days.filter((date) => saait.days.has(date));
    const { total, slots } = saaitTally({
      days: saaitDays,
      halls,
      shifts,
      occupants,
      now,
      today,
    });

    return { year, month, known: saait.known, days: saaitDays, total, slots };
  }

  /**
   * P1f's money, read through its reads (decision 679): the money a cashier has seen on bookings
   * still to come, and the unpaid part of instalments falling due from today to the week's end.
   * Every role that reads the forward book also reads money (decision 671).
   */
  private async moneyFor(today: string, weekEnd: string): Promise<ForwardBookMoney> {
    const [held, due, venue] = await Promise.all([
      this.money.heldAdvances(),
      this.money.dueBetween(today, weekEnd),
      this.names.venue(this.tenant.organizationId),
    ]);

    const currency = toCurrencyCode(venue.currency);

    return {
      heldAdvances: { amountMinor: held, currency },
      dueThisWeek: { amountMinor: due, currency },
    };
  }
}

/** This BS month and the next, those the calendar's table holds. */
function monthsFrom(today: string): BsMonth[] {
  const now = bikramSambatOfDate(today);

  if (!now) {
    return [];
  }

  return [now, monthAfter(now)].filter(({ year, month }) => isBikramSambatMonthKnown(year, month));
}

/** By day, then shift as the venue orders them, then hall: the order a manager reads the week. */
function inSlotOrder(
  bookings: BookingSummary[],
  halls: readonly HallView[],
  shifts: readonly ShiftView[],
): BookingSummary[] {
  const hallOrder = new Map(halls.map(({ id }, index) => [id, index]));
  const shiftOrder = new Map(shifts.map(({ id }, index) => [id, index]));
  const key = ({ slot }: BookingSummary) => [
    slot?.date ?? '',
    shiftOrder.get(slot?.shiftId ?? '') ?? shifts.length,
    hallOrder.get(slot?.hallId ?? '') ?? halls.length,
  ];

  return bookings.toSorted((first, second) => {
    const [a, b] = [key(first), key(second)];

    for (let index = 0; index < a.length; index += 1) {
      const [x, y] = [a[index] ?? '', b[index] ?? ''];

      if (x !== y) {
        return x < y ? -1 : 1;
      }
    }

    return 0;
  });
}
