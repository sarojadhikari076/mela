import type { Headcount, HouseholdView } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { guaranteeDeadline, headcountOf, isRsvpOpen } from '../domain/headcount.js';
import { inviteLinkOf } from '../domain/invite-token.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

import { FunctionReads } from './function-reads.js';
import type { GuestFunction } from './guest-function.js';
import { HouseholdReach } from './household-reach.js';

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
    private readonly reads: FunctionReads,
    private readonly reach: HouseholdReach,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  windowOf(facts: GuestFunction): GuestWindow {
    const guaranteeBy = guaranteeDeadline(facts.date, facts.guaranteeDays);
    const today = dateInNepal(this.clock.now());

    return {
      guaranteeBy,
      isOpen: isRsvpOpen({ status: facts.status, today, date: facts.date, guaranteeBy }),
    };
  }

  async headcount(facts: GuestFunction): Promise<Headcount> {
    const [households, arrived] = await Promise.all([this.households.live(), this.reads.arrived()]);

    // "0 arrived" says nothing before the day: arrivals show once someone is in, or it has come.
    const dayHasCome = facts.date !== null && facts.date <= dateInNepal(this.clock.now());

    return headcountOf(households, {
      ...this.windowOf(facts),
      arrived: arrived !== null && (arrived > 0 || dayHasCome) ? arrived : null,
    });
  }

  /** The household's own link: the storefront's Nepali page, its key after the `#`. */
  linkOf(householdId: string): string {
    return inviteLinkOf(
      this.env.get('WEB_URL'),
      householdId,
      this.env.get('TICKET_SIGNING_SECRET'),
    );
  }

  /**
   * Each household as the family sees it, with whether Mela can send it its invitation now, by the
   * worker's own rule (decision 1133), read for them all at once.
   */
  async viewsOf(
    rows: readonly HouseholdRow[],
    guestFunction: Pick<GuestFunction, 'bookingId'>,
  ): Promise<HouseholdView[]> {
    const channels = await this.reach.channels(rows, guestFunction);

    return rows.map((row) => this.viewOf(row, (channels.get(row.id) ?? null) !== null));
  }

  async oneViewOf(
    row: HouseholdRow,
    guestFunction: Pick<GuestFunction, 'bookingId'>,
  ): Promise<HouseholdView> {
    const [view] = await this.viewsOf([row], guestFunction);

    return view as HouseholdView;
  }

  private viewOf(row: HouseholdRow, reachable: boolean): HouseholdView {
    return {
      id: row.id,
      name: row.name,
      invited: row.invited,
      phone: row.phone,
      email: row.email,
      rsvp:
        row.rsvpCount === null || row.rsvpAt === null
          ? null
          : { count: row.rsvpCount, at: row.rsvpAt.toISOString() },
      textedAt: row.textedAt?.toISOString() ?? null,
      sent:
        row.invitedAt === null || row.invitedVia === null
          ? null
          : { at: row.invitedAt.toISOString(), via: row.invitedVia },
      reachable,
      hasPass: row.passOrderId !== null,
      link: this.linkOf(row.id),
      contactId: row.contactId,
    };
  }
}
