import { Injectable } from '@nestjs/common';

import { OccasionNotFoundError } from '#core/occasion-scope/occasion-errors.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { FamilyBookings } from '../../bookings/index.js';
import { OccasionFacts } from '../../occasions/index.js';
import { isShownToFamily } from '../domain/family-access.js';

import { fromBooking, fromOccasion, type GuestFunction } from './guest-function.js';

/**
 * Finds a function for its guests (decision 1121), and enters the organisation its passes are
 * issued in: a palace booking's venue, read in the venue's context while the booking is the
 * family's; or, for a function no venue booked, Mela's functions organisation. The caller has
 * already decided the function is theirs to reach, and puts it in the occasion's context.
 */
@Injectable()
export class GuestFunctions {
  constructor(
    private readonly bookings: FamilyBookings,
    private readonly occasions: OccasionFacts,
    private readonly tenant: TenantContext,
  ) {}

  /** The function, or null when it is gone or isn't the family's to open. */
  async enter(occasionId: string): Promise<GuestFunction | null> {
    const venue = await this.bookings.venueOf(occasionId);

    if (venue) {
      this.tenant.enter(venue);

      const facts = await this.bookings.facts(occasionId);

      return facts && isShownToFamily(facts.status) ? fromBooking(facts, venue) : null;
    }

    const unbooked = await this.occasions.unbooked(occasionId);

    if (!unbooked) {
      return null;
    }

    const guestFunction = fromOccasion(unbooked);

    this.tenant.enter(guestFunction.organizationId);

    return guestFunction;
  }

  /** For a member's route, whose guard put the function in context: it, or a 404. */
  async open<Result>(
    occasionId: string,
    work: (guestFunction: GuestFunction) => Promise<Result>,
  ): Promise<Result> {
    const guestFunction = await this.enter(occasionId);

    if (!guestFunction) {
      throw new OccasionNotFoundError();
    }

    return work(guestFunction);
  }
}
