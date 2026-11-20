import { storefrontPath, type Headcount, type HouseholdView } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import type { FamilyBookingFacts } from '../../bookings/index.js';
import { guaranteeDeadline, headcountOf, isRsvpOpen } from '../domain/headcount.js';
import { signInvite } from '../domain/invite-token.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

import { FunctionPasses } from './function-passes.js';

/** The answering window of a booking: its deadline, and whether answers are still taken. */
export type GuestWindow = Pick<Headcount, 'guaranteeBy' | 'isOpen'>;

/**
 * What every side of P2b shares (decisions 926 to 929): the guarantee deadline and the answering
 * window from a booking's facts, the expected headcount, and a household's own link. In the
 * booking's venue context, which the caller has entered.
 */
@Injectable()
export class GuestBook {
  constructor(
    private readonly households: HouseholdsRepository,
    private readonly passes: FunctionPasses,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  windowOf(facts: FamilyBookingFacts): GuestWindow {
    const guaranteeBy = guaranteeDeadline(facts.date, facts.guaranteeDays);
    const today = dateInNepal(this.clock.now());

    return {
      guaranteeBy,
      isOpen: isRsvpOpen({ status: facts.status, today, date: facts.date, guaranteeBy }),
    };
  }

  async headcount(facts: FamilyBookingFacts): Promise<Headcount> {
    const [households, arrived] = await Promise.all([
      this.households.live(facts.id),
      this.passes.arrived(facts.id),
    ]);

    return headcountOf(households, { ...this.windowOf(facts), arrived });
  }

  /** The household's own link: the storefront's Nepali page, its key after the `#`. */
  linkOf(householdId: string): string {
    const secret = this.env.get('TICKET_SIGNING_SECRET');

    return `${this.env.get('WEB_URL')}${storefrontPath('ne', `/i/${householdId}`)}#${signInvite(householdId, secret)}`;
  }

  viewOf(row: HouseholdRow): HouseholdView {
    return {
      id: row.id,
      name: row.name,
      invited: row.invited,
      phone: row.phone,
      rsvp:
        row.rsvpCount === null || row.rsvpAt === null
          ? null
          : { count: row.rsvpCount, at: row.rsvpAt.toISOString() },
      textedAt: row.textedAt?.toISOString() ?? null,
      hasPass: row.passOrderId !== null,
      link: this.linkOf(row.id),
    };
  }
}
