import type {
  BookingTerms,
  HallView,
  MenuPackageView,
  PeakPriceView,
  ShiftView,
  VenueAddOnView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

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

  hallsInUse(): Promise<HallView[]> {
    return this.halls.halls();
  }

  shiftsInUse(): Promise<ShiftView[]> {
    return this.halls.shifts();
  }

  packages(): Promise<MenuPackageView[]> {
    return this.prices.packages();
  }

  addOns(): Promise<VenueAddOnView[]> {
    return this.prices.addOns();
  }

  peakPrices(): Promise<PeakPriceView[]> {
    return this.prices.peakPrices();
  }

  /** Null until the venue saves its terms. */
  terms(): Promise<BookingTerms | null> {
    return this.prices.terms();
  }
}
