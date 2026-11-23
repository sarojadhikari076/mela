import {
  isUuid,
  type BookingPaymentView,
  type PaymentMethod,
  type PaymentStatus,
  type RecordPaymentInput,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { assertSamePayment } from '../domain/payment-errors.js';
import type { TakenPayment } from '../domain/takings.js';

/** A payment as a step needs it, read under its lock. */
export type LockedPayment = {
  id: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  method: PaymentMethod;
  payer: string;
  reference: string | null;
  venueBillNumber: string | null;
  receivedByName: string;
};

export type NewPayment = {
  bookingId: string;
  clientKey: string;
  amountMinor: number;
  currency: string;
  method: PaymentMethod;
  payer: string;
  reference: string | null;
  venueBillNumber: string | null;
  receivedById: string;
  receivedByName: string;
};

/** Who did something, as the payment keeps it. */
export type Actor = { id: string; name: string };

type ConfirmArgs = { by: Actor; at: Date; venueBillNumber: string | null };
type VoidArgs = { by: Actor; at: Date; reason: string };

/** A payment with its receipt, as the booking's money page lists it, before its link is made. */
export type PaymentRow = Omit<BookingPaymentView, 'receipt'> & {
  receipt: {
    id: string;
    fiscalYear: string;
    number: number;
    issuedAt: string;
    voided: boolean;
  } | null;
};

const iso = (value: Date | null) => value?.toISOString() ?? null;

/**
 * `booking_payment`, owned by the bookings module (decision 724). Through the tenant client, so
 * every read and write names this venue; the one raw lock names it itself.
 */
@Injectable()
export class PaymentsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /**
   * Whether the payment a retried tap names is recorded already. A key names one payment (decision
   * 1057): the same amount, method and payer are the retry, and any other is refused. Call it with
   * the booking locked.
   */
  async isRecorded(
    transaction: TenantTransaction,
    bookingId: string,
    { key: clientKey, ...asked }: RecordPaymentInput,
  ): Promise<boolean> {
    const earlier = await transaction.bookingPayment.findFirst({
      where: { bookingId, clientKey },
      select: { amountMinor: true, method: true, payer: true },
    });

    if (earlier) {
      assertSamePayment(earlier, asked);
    }

    return earlier !== null;
  }

  async create(transaction: TenantTransaction, payment: NewPayment): Promise<string> {
    const { id } = await transaction.bookingPayment.create({
      data: { ...payment, organizationId: this.tenant.organizationId },
      select: { id: true },
    });

    return id;
  }

  /** Locks one payment of this booking for the step; null when it isn't one. */
  async lock(
    transaction: TenantTransaction,
    bookingId: string,
    paymentId: string,
  ): Promise<LockedPayment | null> {
    if (!isUuid(paymentId)) {
      return null;
    }

    const [row] = await transaction.$queryRaw<
      {
        id: string;
        status: PaymentStatus;
        amount_minor: number;
        currency: string;
        method: PaymentMethod;
        payer: string;
        reference: string | null;
        venue_bill_number: string | null;
        received_by_name: string;
      }[]
    >`
      SELECT id, status, amount_minor, currency, method, payer, reference, venue_bill_number,
             received_by_name
      FROM booking_payment
      WHERE id = ${paymentId}::uuid AND booking_id = ${bookingId}::uuid
        AND organization_id = ${this.tenant.organizationId}::uuid
      FOR UPDATE`;

    return row
      ? {
          id: row.id,
          status: row.status,
          amountMinor: row.amount_minor,
          currency: row.currency.trim(),
          method: row.method,
          payer: row.payer,
          reference: row.reference,
          venueBillNumber: row.venue_bill_number,
          receivedByName: row.received_by_name,
        }
      : null;
  }

  async confirm(
    transaction: TenantTransaction,
    id: string,
    { by, at, venueBillNumber }: ConfirmArgs,
  ): Promise<void> {
    await transaction.bookingPayment.updateMany({
      where: { id, status: 'RECORDED' },
      data: {
        status: 'CONFIRMED',
        confirmedById: by.id,
        confirmedByName: by.name,
        confirmedAt: at,
        venueBillNumber,
      },
    });
  }

  async void(
    transaction: TenantTransaction,
    id: string,
    { by, at, reason }: VoidArgs,
  ): Promise<void> {
    await transaction.bookingPayment.updateMany({
      where: { id, status: { not: 'VOIDED' } },
      data: { status: 'VOIDED', voidedByName: by.name, voidedAt: at, voidReason: reason },
    });
  }

  /** Confirmed money on the booking, oldest first, to put against its schedule. */
  async confirmed(transaction: TenantTransaction | null, bookingId: string) {
    return (transaction ?? this.prisma.client).bookingPayment.findMany({
      where: { bookingId, status: 'CONFIRMED' },
      orderBy: [{ confirmedAt: 'asc' }, { id: 'asc' }],
      select: { amountMinor: true, payer: true },
    });
  }

  /** Every payment on the booking, newest first, with its receipt. */
  async ofBooking(bookingId: string): Promise<PaymentRow[]> {
    const rows = await this.prisma.client.bookingPayment.findMany({
      where: { bookingId },
      orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
      include: {
        receipt: {
          select: { id: true, fiscalYear: true, number: true, issuedAt: true, voidedAt: true },
        },
      },
    });

    return rows.map(({ receipt, ...row }) => ({
      id: row.id,
      amountMinor: row.amountMinor,
      method: row.method,
      payer: row.payer,
      reference: row.reference,
      venueBillNumber: row.venueBillNumber,
      status: row.status,
      receivedByName: row.receivedByName,
      recordedAt: row.recordedAt.toISOString(),
      confirmedByName: row.confirmedByName,
      confirmedAt: iso(row.confirmedAt),
      voidedAt: iso(row.voidedAt),
      voidReason: row.voidReason,
      receipt: receipt && {
        id: receipt.id,
        fiscalYear: receipt.fiscalYear,
        number: receipt.number,
        issuedAt: receipt.issuedAt.toISOString(),
        voided: receipt.voidedAt !== null,
      },
    }));
  }

  /** Payments recorded between two moments, by the cashier who took them (decision 724). */
  async taken(from: Date, to: Date): Promise<TakenPayment[]> {
    const rows = await this.prisma.client.bookingPayment.findMany({
      where: { recordedAt: { gte: from, lt: to } },
      select: {
        receivedById: true,
        receivedByName: true,
        method: true,
        amountMinor: true,
        status: true,
      },
    });

    return rows.map((row) => ({
      cashierId: row.receivedById,
      cashierName: row.receivedByName,
      method: row.method,
      amountMinor: row.amountMinor,
      status: row.status,
    }));
  }

  /** Confirmed money on each of these bookings, in one read, for money due. */
  async confirmedOn(bookingIds: string[]) {
    return bookingIds.length === 0
      ? []
      : this.prisma.client.bookingPayment.findMany({
          where: { bookingId: { in: bookingIds }, status: 'CONFIRMED' },
          orderBy: [{ confirmedAt: 'asc' }, { id: 'asc' }],
          select: { bookingId: true, amountMinor: true, payer: true },
        });
  }

  /**
   * Money seen on this venue's bookings still to come (HELD or CONFIRMED, on or after the day):
   * the advances the forward book says it holds (P1h).
   */
  async seenOnBookingsFrom(day: Date): Promise<number> {
    const { _sum } = await this.prisma.client.bookingPayment.aggregate({
      where: {
        status: 'CONFIRMED',
        booking: { status: { in: ['HELD', 'CONFIRMED'] }, date: { gte: day } },
      },
      _sum: { amountMinor: true },
    });

    return _sum.amountMinor ?? 0;
  }

  /** Recorded money still waiting to be seen on the booking. */
  /** Money recorded on the booking and not yet seen; pass `transaction` when reading inside one. */
  async waiting(bookingId: string, transaction?: TenantTransaction): Promise<number> {
    const { _sum } = await (transaction ?? this.prisma.client).bookingPayment.aggregate({
      where: { bookingId, status: 'RECORDED' },
      _sum: { amountMinor: true },
    });

    return _sum.amountMinor ?? 0;
  }
}
