import { Injectable } from '@nestjs/common';

import { FamilyBookings, type BookingAt } from '../../bookings/index.js';
import { FeatureGate, OrganizationLimits } from '../../platform-settings/index.js';
import { FAMILY_STATUSES } from '../domain/family-access.js';
import { DelegatesRepository } from '../infrastructure/delegates.repository.js';

/**
 * Which bookings a number reaches, across venues (decision 922): those whose own number it is, as
 * host, and those a host trusted it on, as a delegate, while the family can see them. Asked afresh
 * by every request and every code, so nothing about it is ever stored with a proof (923).
 */
@Injectable()
export class FamilyReach {
  constructor(
    private readonly bookings: FamilyBookings,
    private readonly delegates: DelegatesRepository,
    private readonly features: FeatureGate,
    private readonly limits: OrganizationLimits,
  ) {}

  async bookingsOf(phone: string): Promise<BookingAt[]> {
    const [hosted, delegated] = await Promise.all([
      this.bookings.hostedBy(phone, FAMILY_STATUSES),
      this.delegates.delegatedTo(phone),
    ]);
    const trusted = await this.bookings.standing(
      delegated.map(({ bookingId }) => bookingId),
      FAMILY_STATUSES,
    );
    const byId = new Map([...hosted, ...trusted].map((booking) => [booking.id, booking]));

    return [...byId.values()];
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
