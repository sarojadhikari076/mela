import {
  bookingTermsSchema,
  isUuid,
  pricedQuoteSchema,
  type BookingOccasion,
  type BookingStatus,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import type { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

/** A booking and the venue it is at, found across venues by a family's number. */
export type BookingAt = { id: string; organizationId: string };

/** A booking as the family's page starts from it, read in its venue's context. */
export type FamilyBookingRow = {
  id: string;
  status: BookingStatus;
  familyName: string;
  familyPhone: string | null;
  occasion: BookingOccasion;
  hallId: string | null;
  shiftId: string | null;
  date: string | null;
  plates: number | null;
  /** The final count's days before the function, from the terms the family agreed, if they have. */
  guaranteeDays: number | null;
  cancellation: { keptMinor: number; refundMinor: number } | null;
  /** What its money is in (decision 1079). */
  currency: string;
};

const agreedPlates = pricedQuoteSchema.pick({ plates: true });
const agreedGuarantee = bookingTermsSchema.pick({ guaranteeDays: true });

/** One field of a JSON copy the booking keeps, or null when there is no copy or no such field. */
function copied<Shape extends z.ZodType<Record<string, unknown>>, Key extends keyof z.infer<Shape>>(
  schema: Shape,
  json: unknown,
  key: Key,
): z.infer<Shape>[Key] | null {
  const parsed = json === null ? null : schema.safeParse(json);

  return parsed?.success ? (parsed.data[key] ?? null) : null;
}

/**
 * What the family's page reads of a booking (decision 921). A family has no venue, so finding
 * their bookings by number reads across venues, as finding a buyer's orders does (decision 455),
 * through the partial index on `booking.family_phone`; everything else is read in the venue's
 * own context, by the tenant client.
 */
@Injectable()
export class FamilyBookingsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
  ) {}

  /** Across venues: the bookings whose own number is `phone`, in the statuses asked for. */
  hostedBy(phone: string, statuses: readonly BookingStatus[]): Promise<BookingAt[]> {
    return this.prisma.booking.findMany({
      where: { familyPhone: phone, status: { in: [...statuses] } },
      select: { id: true, organizationId: true },
      orderBy: { id: 'asc' },
    });
  }

  /** Across venues: which of these bookings are in the statuses asked for, and where. */
  standing(ids: readonly string[], statuses: readonly BookingStatus[]): Promise<BookingAt[]> {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }

    return this.prisma.booking.findMany({
      where: { id: { in: [...ids] }, status: { in: [...statuses] } },
      select: { id: true, organizationId: true },
      orderBy: { id: 'asc' },
    });
  }

  /** Across venues: the venue a booking is at, or null for an id that is no booking. */
  async venueOf(id: string): Promise<string | null> {
    if (!isUuid(id)) {
      return null;
    }

    const row = await this.prisma.booking.findUnique({
      where: { id },
      select: { organizationId: true },
    });

    return row?.organizationId ?? null;
  }

  /** In the venue's context: the booking's facts, or null. */
  async row(id: string): Promise<FamilyBookingRow | null> {
    if (!isUuid(id)) {
      return null;
    }

    const row = await this.tenantPrisma.client.booking.findFirst({
      where: { id },
      select: {
        id: true,
        status: true,
        familyName: true,
        familyPhone: true,
        occasion: true,
        hallId: true,
        shiftId: true,
        date: true,
        quote: true,
        terms: true,
        cancelKeptMinor: true,
        cancelRefundMinor: true,
        currency: true,
      },
    });

    if (!row) {
      return null;
    }

    const { cancelKeptMinor: keptMinor, cancelRefundMinor: refundMinor } = row;

    return {
      id: row.id,
      status: row.status,
      familyName: row.familyName,
      familyPhone: row.familyPhone,
      occasion: row.occasion,
      hallId: row.hallId,
      shiftId: row.shiftId,
      date: row.date?.toISOString().slice(0, 10) ?? null,
      plates: copied(agreedPlates, row.quote, 'plates'),
      guaranteeDays: copied(agreedGuarantee, row.terms, 'guaranteeDays'),
      cancellation: keptMinor === null || refundMinor === null ? null : { keptMinor, refundMinor },
      currency: row.currency,
    };
  }
}
