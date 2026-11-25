import type { Headcount } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { FamilyBookings } from '../../bookings/index.js';
import { VenueBookingNotFoundError } from '../domain/guest-errors.js';

import { GuestBook } from './guest-book.js';
import { fromBooking } from './guest-function.js';

/**
 * What the venue reads of a family's guests (rule 4, decisions 929 and 1120): the counts, for its
 * own booking. The booking is found in the venue's context first, so a venue reaches no other
 * function; then its function's guest list is counted in the function's own scope, which only
 * this port enters for a venue, and nothing but the counts leaves it.
 */
@Injectable()
export class VenueHeadcount {
  constructor(
    private readonly bookings: FamilyBookings,
    private readonly book: GuestBook,
    private readonly tenant: TenantContext,
    private readonly occasion: OccasionContext,
    private readonly cls: ClsService,
  ) {}

  async of(bookingId: string): Promise<Headcount> {
    const facts = await this.bookings.facts(bookingId);

    if (!facts) {
      throw new VenueBookingNotFoundError();
    }

    const { organizationId } = this.tenant;

    return this.cls.run(async () => {
      this.tenant.enter(organizationId);
      this.occasion.enterFunction(facts.id);

      return await this.book.headcount(fromBooking(facts, organizationId));
    });
  }
}
