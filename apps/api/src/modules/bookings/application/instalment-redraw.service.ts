import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { VenueReads } from '../../venues/index.js';
import { redrawnSchedule } from '../domain/instalment-redraw.js';
import { BookingAgreementsRepository } from '../infrastructure/booking-agreements.repository.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';
import { InstalmentsRepository } from '../infrastructure/instalments.repository.js';

/**
 * Keeps a booking's payment schedule to what was agreed (decision 728): after an agreed change, a
 * new total or a new function day, its instalments are drawn again from the booking as it now
 * stands. Called by P1g's steps in their own transaction, under the booking's lock they already
 * hold; payments aren't touched.
 */
@Injectable()
export class ScheduleFollowsAgreement {
  constructor(
    private readonly instalments: InstalmentsRepository,
    private readonly bookings: BookingsRepository,
    private readonly agreements: BookingAgreementsRepository,
    private readonly venue: VenueReads,
  ) {}

  /** True when the schedule was drawn again; false for a booking with none, or no agreement. */
  async redrawIn(transaction: TenantTransaction, bookingId: string): Promise<boolean> {
    const existing = await this.instalments.ofBooking(bookingId, transaction);
    const view = await this.bookings.view(bookingId, transaction);
    const agreement = await this.agreements.of(transaction, bookingId);

    if (
      existing.length === 0 ||
      !view?.slot ||
      view.totalMinor === null ||
      view.advanceMinor === null
    ) {
      return false;
    }

    const balanceDueDays =
      agreement?.terms.balanceDueDays ?? (await this.venue.terms(transaction))?.balanceDueDays ?? 0;
    const redrawn = redrawnSchedule(existing, {
      totalMinor: view.totalMinor,
      advanceMinor: view.advanceMinor,
      balanceDueDays,
      functionOn: view.slot.date,
    });

    if (!redrawn) {
      return false;
    }

    await this.instalments.replace(transaction, bookingId, redrawn);

    return true;
  }
}
