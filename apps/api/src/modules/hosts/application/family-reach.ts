import { FAMILY_BOOKING_STATUSES } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { FamilyBookings, type BookingAt } from '../../bookings/index.js';
import { OccasionReach } from '../../occasions/index.js';
import { FeatureGate, OrganizationLimits } from '../../platform-settings/index.js';

/**
 * Which bookings a number reaches, across venues (decisions 922 and 1118): those whose function it
 * is live on, as host (the booking's own number) or co-host (a delegate the host trusted), while
 * the family can see them. Asked afresh by every request and every code, so nothing about it is
 * ever stored with a proof (923).
 */
@Injectable()
export class FamilyReach {
  constructor(
    private readonly bookings: FamilyBookings,
    private readonly occasions: OccasionReach,
    private readonly features: FeatureGate,
    private readonly limits: OrganizationLimits,
  ) {}

  async bookingsOf(phone: string): Promise<BookingAt[]> {
    return this.bookings.standing(await this.occasions.onBookings(phone), FAMILY_BOOKING_STATUSES);
  }

  /**
   * Whether a code may be texted to the number: it reaches a booking at a venue staff have
   * approved to text (decision 738). A venue nobody approved can't make Mela text anyone, by
   * writing a stranger's number on a booking and asking for their code.
   */
  async mayBeTexted(phone: string): Promise<boolean> {
    const venues = new Set(
      (await this.bookingsOf(phone)).map(({ organizationId }) => organizationId),
    );

    for (const organizationId of venues) {
      if (await this.venueMayText(organizationId)) {
        return true;
      }
    }

    return false;
  }

  private async venueMayText(organizationId: string): Promise<boolean> {
    return (
      (await this.features.isOn(organizationId, 'sms')) &&
      (await this.limits.limitFor(organizationId, 'smsPerDay')) > 0
    );
  }
}
