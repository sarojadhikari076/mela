import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

/**
 * How many bookings stand on a hall or a shift from a day on: held, confirmed or completed, the
 * states whose hall blocks are written (decision 678). Venues asks before it changes what a block
 * was written from, and `bookings`, which stands above venues, answers: venues can't import it, so
 * this is the port and `bookings/infrastructure/standing-bookings.ts` the adapter.
 */
export abstract class StandingBookings {
  /** Bookings in this hall itself. A combined hall's bookings name the combined hall. */
  abstract onHall(transaction: TenantTransaction, hallId: string, from: string): Promise<number>;

  abstract onShift(transaction: TenantTransaction, shiftId: string, from: string): Promise<number>;
}

/** Where `bookings` isn't loaded, nothing stands on anything. */
export class NoStandingBookings extends StandingBookings {
  onHall(): Promise<number> {
    return Promise.resolve(0);
  }

  onShift(): Promise<number> {
    return Promise.resolve(0);
  }
}
