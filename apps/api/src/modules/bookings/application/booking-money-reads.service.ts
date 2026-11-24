import type { BookingMoney, MoneyDue, TakingsQuery, TakingsView } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { BookingNotFoundError } from '../domain/booking-errors.js';
import { dueBy, instalmentDues } from '../domain/instalment-dues.js';
import { takingsByCashier } from '../domain/takings.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';
import { InstalmentsRepository } from '../infrastructure/instalments.repository.js';
import { PaymentsRepository } from '../infrastructure/payments.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';

import { ReceiptLinks } from './receipt-links.js';

/** The start of a day on Nepal's clock, which never changes its offset. */
const startOf = (day: string) => new Date(`${day}T00:00:00+05:45`);

const receiptNumber = (fiscalYear: string, number: number) =>
  `${fiscalYear}-${String(number).padStart(4, '0')}`;

/**
 * What a venue reads of its money (decisions 724 and 726): one booking's schedule, payments and
 * what it owes; takings by cashier over some days; and money due by a day across its bookings.
 * Only confirmed money counts as paid, by the pure functions in `domain`.
 */
@Injectable()
export class BookingMoneyReads {
  constructor(
    private readonly bookings: BookingsRepository,
    private readonly payments: PaymentsRepository,
    private readonly instalments: InstalmentsRepository,
    private readonly names: ReceiptNamesRepository,
    private readonly links: ReceiptLinks,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async money(bookingId: string): Promise<BookingMoney> {
    const booking = await this.bookings.view(bookingId);

    if (!booking) {
      throw new BookingNotFoundError();
    }

    const [schedule, payments, waitingMinor] = await Promise.all([
      this.instalments.ofBooking(bookingId),
      this.payments.ofBooking(bookingId),
      this.payments.waiting(bookingId),
    ]);
    // Oldest seen first, as the receipt and the reminders put them against the schedule.
    const paid = payments
      .filter(({ status }) => status === 'CONFIRMED')
      .toSorted((a, b) => (a.confirmedAt ?? '').localeCompare(b.confirmedAt ?? ''))
      .map(({ amountMinor, payer }) => ({ amountMinor, payer }));
    const dues = instalmentDues(schedule, paid, this.today());
    const scheduled = schedule.length > 0;

    return {
      // The booking's own, which a past booking keeps when the venue's changes (decision 1079).
      currency: booking.currency,
      totalMinor: scheduled ? dues.totalMinor : null,
      instalments: dues.instalments.map(
        ({ id, stage, sequence, dueOn, payer, amountMinor, paidMinor, dueMinor, overdue }) => ({
          id,
          stage,
          sequence,
          dueOn,
          payer,
          amountMinor,
          paidMinor,
          dueMinor,
          overdue,
        }),
      ),
      paidMinor: dues.paidMinor,
      dueMinor: dues.dueMinor,
      overdueMinor: dues.overdueMinor,
      overpaidMinor: scheduled ? dues.overpaidMinor : 0,
      waitingMinor,
      advanceCovered: scheduled && dues.advanceCovered,
      payments: payments.map(({ receipt, ...payment }) => ({
        ...payment,
        receipt: receipt && {
          id: receipt.id,
          number: receiptNumber(receipt.fiscalYear, receipt.number),
          issuedAt: receipt.issuedAt,
          voided: receipt.voided,
          link: this.links.linkFor(receipt.id),
        },
      })),
    };
  }

  async takings({ from, to }: TakingsQuery): Promise<TakingsView> {
    const [rows, venue] = await Promise.all([
      to < from ? [] : this.payments.taken(startOf(from), startOf(addDays(to, 1))),
      this.names.venue(this.tenant.organizationId),
    ]);

    return { currency: venue.currency, from, to, ...takingsByCashier(rows) };
  }

  async moneyDue(by: string): Promise<MoneyDue> {
    const [owing, venue] = await Promise.all([
      this.instalments.owingBy(by),
      this.names.venue(this.tenant.organizationId),
    ]);
    const paid = await this.payments.confirmedOn(owing.map(({ bookingId }) => bookingId));
    const today = this.today();
    const bookings = owing
      .map(({ bookingId, familyName, date, instalments }) => {
        const dues = instalmentDues(
          instalments,
          paid.filter((payment) => payment.bookingId === bookingId),
          today,
        );

        return {
          bookingId,
          familyName,
          date,
          dueByMinor: dueBy(dues, by),
          overdueMinor: dues.overdueMinor,
          nextDueOn: dues.next?.dueOn ?? null,
        };
      })
      .filter(({ dueByMinor }) => dueByMinor > 0);

    return {
      currency: venue.currency,
      by,
      bookings,
      dueByMinor: bookings.reduce((total, { dueByMinor }) => total + dueByMinor, 0),
      overdueMinor: bookings.reduce((total, { overdueMinor }) => total + overdueMinor, 0),
    };
  }

  /** Advances held: money seen on bookings still to come, for the forward book (P1h). */
  heldAdvances(): Promise<number> {
    return this.payments.seenOnBookingsFrom(new Date(`${this.today()}T00:00:00Z`));
  }

  /** The unpaid part of instalments due from one day to another, both included (P1h). */
  async dueBetween(from: string, to: string): Promise<number> {
    const owing = await this.instalments.owingBy(to);
    const paid = await this.payments.confirmedOn(owing.map(({ bookingId }) => bookingId));
    const today = this.today();

    return owing
      .flatMap(
        ({ bookingId, instalments }) =>
          instalmentDues(
            instalments,
            paid.filter((payment) => payment.bookingId === bookingId),
            today,
          ).instalments,
      )
      .filter(({ dueOn }) => dueOn >= from && dueOn <= to)
      .reduce((total, { dueMinor }) => total + dueMinor, 0);
  }

  private today(): string {
    return dateInNepal(this.clock.now());
  }
}
