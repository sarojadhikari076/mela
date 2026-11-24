import type { UpdateOrganizationInput } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import {
  BookingsStillStandingError,
  TicketsStillSellingError,
} from '../domain/organization-errors.js';
import { dropsTickets, type OrganizationSettings } from '../domain/setting-changes.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';
import { StandingBookingsReadModel } from '../infrastructure/standing-bookings.read-model.js';

/**
 * What an organisation can't change while it has something standing on it, asked under its row
 * lock, so an event can't be published or a hall held between the check and the change.
 *
 * - Tickets stay on while a published event is still to come (decision 670).
 * - A venue keeps its currency while a booking from today on stands (decision 1066): a standing
 *   booking's quote, advance and payments are in the currency it was agreed in, and a payment is
 *   recorded in the venue's.
 */
@Injectable()
export class SettingChangeRules {
  constructor(
    private readonly organizations: OrganizationsRepository,
    private readonly standingBookings: StandingBookingsReadModel,
    private readonly clock: Clock,
  ) {}

  async check(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    before: OrganizationSettings,
    changes: UpdateOrganizationInput,
  ): Promise<void> {
    const now = this.clock.now();

    if (
      dropsTickets(changes, before) &&
      (await this.organizations.hasEventsToCome(transaction, organizationId, now))
    ) {
      throw new TicketsStillSellingError();
    }

    if (changes.currency === undefined || changes.currency === before.currency) {
      return;
    }

    const standing = await this.standingBookings.count(
      transaction,
      organizationId,
      dateInNepal(now),
    );

    if (standing > 0) {
      throw new BookingsStillStandingError(standing);
    }
  }
}
