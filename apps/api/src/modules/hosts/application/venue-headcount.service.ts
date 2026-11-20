import type { Headcount } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { FamilyBookings } from '../../bookings/index.js';
import { VenueBookingNotFoundError } from '../domain/guest-errors.js';

import { GuestBook } from './guest-book.js';

/**
 * What the venue reads of a family's guests (rule 4, decision 929): the counts, for its own
 * booking, in its own context. Never a household's name, number or answer.
 */
@Injectable()
export class VenueHeadcount {
  constructor(
    private readonly bookings: FamilyBookings,
    private readonly book: GuestBook,
  ) {}

  async of(bookingId: string): Promise<Headcount> {
    const facts = await this.bookings.facts(bookingId);

    if (!facts) {
      throw new VenueBookingNotFoundError();
    }

    return this.book.headcount(facts);
  }
}
