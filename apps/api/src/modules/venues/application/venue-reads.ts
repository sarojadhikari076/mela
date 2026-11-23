import type {
  BookingTerms,
  HallView,
  MenuPackageView,
  PeakPriceView,
  ShiftView,
  VenueAddOnView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { HallsRepository } from '../infrastructure/halls.repository.js';
import { PriceCardRepository } from '../infrastructure/price-card.repository.js';

/**
 * What other modules may read of a venue (doc 22): its halls in use, with the parts a combined
 * hall stands on and their rents, its shifts, its price card and its booking terms. Reads only, so
 * `bookings` lays out a calendar, times a hold and prices a quote without reaching into this
 * module's tables or its writes.
 */
@Injectable()
export class VenueReads {
  constructor(
    private readonly halls: HallsRepository,
    private readonly prices: PriceCardRepository,
  ) {}

  /**
   * Holds the slot's hall, its parts and its shift still until the hold's transaction ends, so
   * what it reads next is what its blocks are written from (decision 678).
   */
  lockForHold(transaction: TenantTransaction, hallId: string, shiftId: string): Promise<void> {
    return this.halls.lockForHold(transaction, hallId, shiftId);
  }

  // A caller inside a transaction passes it to each read below. A read on the plain client would
  // wait for a second pooled connection while the first holds the booking's locks, and enough of
  // those at once leave every transaction waiting on a connection none of them will free.

  hallsInUse(transaction?: TenantTransaction): Promise<HallView[]> {
    return this.halls.halls(transaction);
  }

  shiftsInUse(transaction?: TenantTransaction): Promise<ShiftView[]> {
    return this.halls.shifts(transaction);
  }

  packages(transaction?: TenantTransaction): Promise<MenuPackageView[]> {
    return this.prices.packages(transaction);
  }

  addOns(transaction?: TenantTransaction): Promise<VenueAddOnView[]> {
    return this.prices.addOns(transaction);
  }

  peakPrices(transaction?: TenantTransaction): Promise<PeakPriceView[]> {
    return this.prices.peakPrices(transaction);
  }

  /** Null until the venue saves its terms. */
  terms(transaction?: TenantTransaction): Promise<BookingTerms | null> {
    return this.prices.terms(transaction);
  }
}
