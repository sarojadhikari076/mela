import { Global, Injectable, Module } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { StandingBookings } from '../../venues/index.js';
import { STANDING } from '../domain/booking-status.js';

/**
 * What `venues` asks before it changes a hall or shift (decision 678): how many bookings stand on
 * it from a day on, in the venue's own transaction, so a refusal and the change agree. Read on the
 * tenant client, so another venue's bookings never count.
 */
@Injectable()
class BookingsOnVenue extends StandingBookings {
  onHall(transaction: TenantTransaction, hallId: string, from: string): Promise<number> {
    return this.count(transaction, { hallId }, from);
  }

  onShift(transaction: TenantTransaction, shiftId: string, from: string): Promise<number> {
    return this.count(transaction, { shiftId }, from);
  }

  private count(
    transaction: TenantTransaction,
    on: { hallId: string } | { shiftId: string },
    from: string,
  ): Promise<number> {
    return transaction.booking.count({
      where: { ...on, status: { in: [...STANDING] }, date: { gte: new Date(`${from}T00:00:00Z`) } },
    });
  }
}

/**
 * Hands the adapter to `venues`, which can't import this module, through Nest's global scope: its
 * `VenueService` takes `StandingBookings` as optional and answers "none" without it.
 */
@Global()
@Module({
  providers: [{ provide: StandingBookings, useClass: BookingsOnVenue }],
  exports: [StandingBookings],
})
export class StandingBookingsModule {}
