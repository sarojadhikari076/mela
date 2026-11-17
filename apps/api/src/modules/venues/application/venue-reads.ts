import type { BookingTerms, HallView, ShiftView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { HallsRepository } from '../infrastructure/halls.repository.js';
import { PriceCardRepository } from '../infrastructure/price-card.repository.js';

/**
 * What other modules may read of a venue (doc 22): its halls in use, with the parts a combined
 * hall stands on, its shifts and its booking terms. Reads only, so `bookings` lays out a calendar
 * and times a hold without reaching into this module's tables or its writes.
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

  /** Null until the venue saves its terms. */
  terms(): Promise<BookingTerms | null> {
    return this.prices.terms();
  }
}
