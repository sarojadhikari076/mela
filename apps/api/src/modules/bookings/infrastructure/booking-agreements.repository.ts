import { bookingTermsSchema, type BookingTerms, type BookingView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

/** What a family agreed: the terms copied with the quote they accepted, and its total (P1e). */
export type Agreement = { terms: BookingTerms; totalMinor: number };

/**
 * The agreement a booking holds the family and the venue to (decision 700), as P1g's changes read
 * it: a cancellation is settled by these terms, never the venue's current ones.
 */
@Injectable()
export class BookingAgreementsRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  /** Null before the family agrees a quote. */
  async of(transaction: TenantTransaction, bookingId: string): Promise<Agreement | null> {
    const row = await transaction.booking.findFirst({
      where: { id: bookingId },
      select: { terms: true, totalMinor: true },
    });

    return row?.terms != null && row.totalMinor !== null
      ? { terms: bookingTermsSchema.parse(row.terms), totalMinor: row.totalMinor }
      : null;
  }

  /** Records what a cancellation by the terms kept, refunded and left unpaid (decision 707). */
  async recordCancellation(
    transaction: TenantTransaction,
    bookingId: string,
    settled: NonNullable<BookingView['cancellation']>,
  ): Promise<void> {
    await transaction.booking.updateMany({
      where: { id: bookingId },
      data: {
        cancelKeepBp: settled.keepBp,
        cancelKeptMinor: settled.keptMinor,
        cancelRefundMinor: settled.refundMinor,
        cancelUnpaidMinor: settled.unpaidMinor,
      },
    });
  }

  /** What a cancellation by the terms kept and refunded, or null for any other booking. */
  async cancellationOf(
    bookingId: string,
    transaction?: TenantTransaction,
  ): Promise<BookingView['cancellation']> {
    const client = transaction ?? this.prisma.client;
    const row = await client.booking.findFirst({
      where: { id: bookingId },
      select: {
        cancelKeepBp: true,
        cancelKeptMinor: true,
        cancelRefundMinor: true,
        cancelUnpaidMinor: true,
      },
    });

    return row?.cancelKeepBp == null
      ? null
      : {
          keepBp: row.cancelKeepBp,
          keptMinor: row.cancelKeptMinor ?? 0,
          refundMinor: row.cancelRefundMinor ?? 0,
          unpaidMinor: row.cancelUnpaidMinor ?? 0,
        };
  }
}
