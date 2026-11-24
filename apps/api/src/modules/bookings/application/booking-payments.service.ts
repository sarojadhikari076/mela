import type {
  BookingMoney,
  ConfirmPaymentInput,
  RecordPaymentInput,
  ScheduleInput,
  VoidPaymentInput,
} from '@mela/contracts';
import { readableCode } from '@mela/contracts';
import { dateInNepal, nepaliFiscalYear } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { DocumentNumbers } from '../../invoices/index.js';
import { VenueReads } from '../../venues/index.js';
import {
  BookingNotFoundError,
  BookingStatusConflictError,
  BookingTermsMissingError,
  HoldLapsedError,
} from '../domain/booking-errors.js';
import { instalmentDues } from '../domain/instalment-dues.js';
import { instalmentSchedule } from '../domain/instalment-schedule.js';
import {
  PaymentAfterCancellationError,
  PaymentNotFoundError,
  PaymentStatusConflictError,
} from '../domain/payment-errors.js';
import { stillStands } from '../domain/slots.js';
import { BookingsRepository, type LockedBooking } from '../infrastructure/bookings.repository.js';
import { InstalmentsRepository } from '../infrastructure/instalments.repository.js';
import {
  PaymentsRepository,
  type Actor,
  type LockedPayment,
} from '../infrastructure/payments.repository.js';
import { ReceiptNamesRepository } from '../infrastructure/receipt-names.repository.js';
import { ReceiptsRepository } from '../infrastructure/receipts.repository.js';

import { BookingConfirmations } from './booking-confirmations.js';
import { BookingMoneyReads } from './booking-money-reads.service.js';
import { PaidSoFar } from './paid-so-far.js';
import { ReceiptLinks, type IssuedReceipt } from './receipt-links.js';

/** A booking takes money once its hall is held, and keeps taking it until the balance is in. */
const TAKES_MONEY = new Set(['HELD', 'CONFIRMED', 'COMPLETED']);

type MoneyChange = 'scheduled' | 'recorded' | 'confirmed' | 'voided';

type ReceiptContext = {
  venue: { name: string; currency: string };
  halls: { id: string; name: string }[];
};

type SeeArgs = { booking: LockedBooking; payment: LockedPayment; context: ReceiptContext };

/**
 * A booking's money (doc 22, P1f; decisions 722 to 726): its schedule, payments recorded, the
 * money seen and its receipt, and voids. Every step locks the booking row first, as P1d's steps
 * do, then the payment, so two cashiers on one booking take turns and never deadlock. A receipt's
 * number is taken last in the payment's transaction, so it is used or given back with it.
 */
@Injectable()
export class BookingPayments {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly bookings: BookingsRepository,
    private readonly payments: PaymentsRepository,
    private readonly instalments: InstalmentsRepository,
    private readonly receipts: ReceiptsRepository,
    private readonly names: ReceiptNamesRepository,
    private readonly numbers: DocumentNumbers,
    private readonly venue: VenueReads,
    private readonly links: ReceiptLinks,
    private readonly reads: BookingMoneyReads,
    private readonly confirmations: BookingConfirmations,
    private readonly paidSoFar: PaidSoFar,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async setSchedule(bookingId: string, input: ScheduleInput): Promise<BookingMoney> {
    const terms = await this.venue.terms();

    if (!terms) {
      throw new BookingTermsMissingError();
    }

    await this.prisma.client.$transaction(async (transaction) => {
      const booking = await this.lockTaking(transaction, bookingId);
      // One after the other: a transaction is one connection, which runs one query at a time.
      const view = await this.bookings.view(booking.id, transaction);
      const before = await this.instalments.ofBooking(booking.id, transaction);
      // An accepted quote fixes the total and the advance that confirms the booking (P1e).
      const quoted = view?.advanceMinor != null && view.totalMinor != null;
      const totalMinor = quoted ? (view.totalMinor ?? 0) : input.totalMinor;
      const instalments = instalmentSchedule({
        ...input,
        totalMinor,
        advanceBp: terms.advanceBp,
        ...(quoted && { advanceMinor: view.advanceMinor ?? 0 }),
        balanceDueDays: terms.balanceDueDays,
        // A changed schedule keeps the day its advance was first asked for.
        bookedOn: before.find(({ stage }) => stage === 'ADVANCE')?.dueOn ?? this.today(),
        functionOn: booking.slot?.date ?? '',
      });

      await this.instalments.replace(transaction, booking.id, instalments);
      await this.record(transaction, booking, 'scheduled', totalMinor);
      await this.confirmations.confirmIfAdvanceCovered(
        transaction,
        booking.id,
        await this.paidSoFar.paidFor(transaction, booking.id),
      );
    });

    return this.reads.money(bookingId);
  }

  async recordPayment(bookingId: string, input: RecordPaymentInput): Promise<BookingMoney> {
    const by = this.actor();
    const context = await this.receiptContext();
    const issued = await this.prisma.client.$transaction(async (transaction) => {
      const booking = await this.lockTaking(transaction, bookingId);

      if (await this.payments.isRecorded(transaction, booking.id, input)) {
        return null;
      }

      const paymentId = await this.payments.create(transaction, {
        bookingId: booking.id,
        clientKey: input.key,
        amountMinor: input.amountMinor,
        // The booking's, which the database also holds it to (decision 1079).
        currency: booking.currency,
        method: input.method,
        payer: input.payer,
        reference: input.reference,
        venueBillNumber: input.venueBillNumber,
        receivedById: by.id,
        receivedByName: by.name,
      });

      await this.record(transaction, booking, 'recorded', input.amountMinor);

      if (!input.seen) {
        return null;
      }

      const payment = await this.payments.lock(transaction, booking.id, paymentId);

      return (
        payment && this.seeIn(transaction, { booking, payment, context }, input.venueBillNumber)
      );
    });

    await this.textReceipt(bookingId, issued);

    return this.reads.money(bookingId);
  }

  async confirm(
    bookingId: string,
    paymentId: string,
    { venueBillNumber }: ConfirmPaymentInput,
  ): Promise<BookingMoney> {
    const context = await this.receiptContext();
    const issued = await this.prisma.client.$transaction(async (transaction) => {
      const booking = await this.lockTaking(transaction, bookingId);
      const payment = await this.payments.lock(transaction, booking.id, paymentId);

      if (!payment) {
        throw new PaymentNotFoundError();
      }

      if (payment.status !== 'RECORDED') {
        throw new PaymentStatusConflictError();
      }

      return this.seeIn(
        transaction,
        { booking, payment, context },
        venueBillNumber ?? payment.venueBillNumber,
      );
    });

    await this.textReceipt(bookingId, issued);

    return this.reads.money(bookingId);
  }

  async void(
    bookingId: string,
    paymentId: string,
    { reason }: VoidPaymentInput,
  ): Promise<BookingMoney> {
    await this.prisma.client.$transaction(async (transaction) => {
      const booking = await this.bookings.lock(transaction, bookingId);
      const payment = booking && (await this.payments.lock(transaction, booking.id, paymentId));

      if (!booking) {
        throw new BookingNotFoundError();
      }

      if (!payment) {
        throw new PaymentNotFoundError();
      }

      if (booking.status === 'CANCELLED') {
        throw new PaymentAfterCancellationError();
      }

      if (payment.status === 'VOIDED') {
        throw new PaymentStatusConflictError();
      }

      const at = this.clock.now();

      await this.payments.void(transaction, payment.id, { by: this.actor(), at, reason });
      await this.receipts.void(transaction, payment.id, { at, reason });
      await this.record(transaction, booking, 'voided', payment.amountMinor);
    });

    return this.reads.money(bookingId);
  }

  /**
   * The money seen (decision 724): the payment confirmed and its receipt issued, with the
   * booking confirmed if this covers its advance. The receipt's number is the last thing taken.
   */
  private async seeIn(
    transaction: TenantTransaction,
    { booking, payment, context }: SeeArgs,
    venueBillNumber: string | null,
  ): Promise<IssuedReceipt> {
    const now = this.clock.now();
    const organizationId = this.tenant.organizationId;

    await this.payments.confirm(transaction, payment.id, {
      by: this.actor(),
      at: now,
      venueBillNumber,
    });

    const { halls, venue } = context;
    const paid = await this.payments.confirmed(transaction, booking.id);
    const schedule = await this.instalments.ofBooking(booking.id, transaction);
    const dues = instalmentDues(schedule, paid, this.today());

    // HELD → CONFIRMED in the payment's own transaction, on the money seen so far (decision 725).
    await this.confirmations.confirmIfAdvanceCovered(
      transaction,
      booking.id,
      await this.paidSoFar.paidFor(transaction, booking.id),
    );
    await this.record(transaction, booking, 'confirmed', payment.amountMinor);

    const fiscalYear = nepaliFiscalYear(now);
    const number = await this.numbers.next(transaction, {
      organizationId,
      series: 'RECEIPT',
      fiscalYear,
    });
    const receiptId = await this.receipts.create(transaction, {
      bookingId: booking.id,
      paymentId: payment.id,
      fiscalYear,
      number,
      amountMinor: payment.amountMinor,
      issuedAt: now,
      facts: {
        venueName: venue.name,
        fiscalYear,
        number,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        method: payment.method,
        reference: payment.reference,
        venueBillNumber,
        receivedFrom: payment.payer,
        cashierName: payment.receivedByName,
        bookingCode: readableCode(booking.id),
        hallName: halls.find(({ id }) => id === booking.slot?.hallId)?.name ?? '',
        functionOn: booking.slot?.date ?? '',
        paidToDateMinor: dues.paidMinor,
        balanceMinor: schedule.length > 0 ? dues.dueMinor : null,
      },
    });

    return {
      organizationId,
      bookingId: booking.id,
      receiptId,
      venueName: venue.name,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
    };
  }

  /** The booking, locked, if it can take money now; its hall must be held. */
  private async lockTaking(
    transaction: TenantTransaction,
    bookingId: string,
  ): Promise<LockedBooking> {
    const booking = await this.bookings.lock(transaction, bookingId);

    if (!booking) {
      throw new BookingNotFoundError();
    }

    if (!TAKES_MONEY.has(booking.status) || !booking.slot) {
      throw new BookingStatusConflictError();
    }

    // Money doesn't revive a lapsed hold: the hall may be another family's by now (decision 1056).
    if (!stillStands(booking, this.clock.now())) {
      throw new HoldLapsedError();
    }

    return booking;
  }

  private async record(
    transaction: TenantTransaction,
    booking: LockedBooking,
    change: MoneyChange,
    amountMinor: number,
  ): Promise<void> {
    await this.audit.record(transaction, {
      organizationId: this.tenant.organizationId,
      action: 'BOOKING_MONEY_CHANGED',
      targetId: booking.id,
      targetLabel: booking.familyName,
      after: { change, amountMinor: String(amountMinor) },
    });
  }

  private async textReceipt(bookingId: string, issued: IssuedReceipt | null): Promise<void> {
    if (issued) {
      const booking = await this.bookings.view(bookingId);

      await this.links.text(issued, booking?.phone ?? null);
    }
  }

  /**
   * What a receipt names that the payment's transaction doesn't lock: the venue and its halls,
   * read before it starts, so no other connection is waited on while the locks are held.
   */
  private async receiptContext(): Promise<ReceiptContext> {
    const [venue, halls] = await Promise.all([
      this.names.venue(this.tenant.organizationId),
      this.venue.hallsInUse(),
    ]);

    return { venue, halls };
  }

  private actor(): Actor {
    const actor = this.audit.actor;

    return { id: actor?.id ?? this.tenant.member.userId, name: actor?.name ?? '' };
  }

  private today(): string {
    return dateInNepal(this.clock.now());
  }
}
