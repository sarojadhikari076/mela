import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

/** `bookings`' own `STANDING`, which this module can't import: `bookings` sits above it. */
const STANDING: Prisma.EnumBookingStatusFilter = { in: ['HELD', 'CONFIRMED', 'COMPLETED'] };

/**
 * How many of a venue's bookings stand from a day on (decision 1066), asked under the
 * organisation's row lock before its currency changes, so a hold can't be written in between.
 */
@Injectable()
export class StandingBookingsReadModel {
  count(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    from: string,
  ): Promise<number> {
    return transaction.booking.count({
      where: { organizationId, status: STANDING, date: { gte: new Date(`${from}T00:00:00Z`) } },
    });
  }
}
