import { pricedQuoteSchema, quoteInputSchema, type BookingOccasion } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import type { SheetSource } from '../domain/function-sheet.js';

import { toDay } from './bookings.repository.js';

const SELECT = {
  id: true,
  status: true,
  familyName: true,
  familyPhone: true,
  occasion: true,
  guests: true,
  notes: true,
  hallId: true,
  shiftId: true,
  date: true,
  heldUntil: true,
  quote: true,
  quotes: {
    where: { acceptedAt: { not: null }, replacedAt: null },
    select: { input: true },
    take: 1,
  },
} as const;

const agreedPart = pricedQuoteSchema.pick({ lines: true, plates: true, hallIncluded: true });

type Row = {
  id: string;
  status: string;
  familyName: string;
  familyPhone: string | null;
  occasion: BookingOccasion;
  guests: number | null;
  notes: string;
  hallId: string | null;
  shiftId: string | null;
  date: Date | null;
  heldUntil: Date | null;
  quote: unknown;
  quotes: { input: unknown }[];
};

/**
 * A booking that has a function to work from (decision 680): held while its hold stands,
 * confirmed, or completed, with a slot. An enquiry, a lapsed hold and a cancellation have none.
 */
function toSheetSource(row: Row, now: Date): SheetSource | null {
  const { hallId, shiftId, date, status, quote, quotes } = row;
  const stands =
    status === 'CONFIRMED' ||
    status === 'COMPLETED' ||
    (status === 'HELD' && row.heldUntil !== null && row.heldUntil > now);

  if (!stands || !hallId || !shiftId || !date) {
    return null;
  }

  const [agreedQuote] = quotes;
  const priced = quote === null ? null : agreedPart.parse(quote);

  return {
    id: row.id,
    status,
    familyName: row.familyName,
    familyPhone: row.familyPhone,
    occasion: row.occasion,
    guests: row.guests,
    notes: row.notes,
    hallId,
    shiftId,
    date: date.toISOString().slice(0, 10),
    agreed: priced && {
      ...priced,
      packageId: agreedQuote ? quoteInputSchema.parse(agreedQuote.input).packageId : null,
    },
  };
}

/** The function sheet's reads, on the tenant client, so a venue reads only its own bookings. */
@Injectable()
export class FunctionSheetsRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  /** One booking's sheet, or null when it has none; undefined when there is no such booking. */
  async one(bookingId: string, now: Date): Promise<SheetSource | null | undefined> {
    const row = await this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      select: SELECT,
    });

    return row ? toSheetSource(row, now) : undefined;
  }

  /** Every booking with a function from `from` to `to`, both days included. */
  async between(from: string, to: string, now: Date): Promise<SheetSource[]> {
    const rows = await this.prisma.client.booking.findMany({
      where: {
        date: { gte: toDay(from), lte: toDay(to) },
        status: { in: ['HELD', 'CONFIRMED', 'COMPLETED'] },
      },
      orderBy: { id: 'asc' },
      select: SELECT,
    });

    return rows.flatMap((row) => toSheetSource(row, now) ?? []);
  }
}
