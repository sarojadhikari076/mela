import type {
  DelegateView,
  FamilyAccess,
  FamilyBooking,
  FamilyBookingList,
  FamilyBookingSummary,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { FamilyBookings, type FamilyBookingFacts } from '../../bookings/index.js';
import { accessOf, canDo, isShownToFamily } from '../domain/family-access.js';
import { readFamilySession } from '../domain/family-session.js';
import {
  FamilyBookingNotFoundError,
  FamilyProofNotFreshError,
  FamilySessionNotValidError,
} from '../domain/host-errors.js';
import { asLive, DelegatesRepository } from '../infrastructure/delegates.repository.js';

import { FamilyReach } from './family-reach.js';
import { GuestBook } from './guest-book.js';

/** A booking a proved number may read, with who the reader is on it. */
export type OpenedBooking = {
  facts: FamilyBookingFacts;
  access: FamilyAccess;
  delegates: DelegateView[];
};

const summaryOf = ({ facts, access }: OpenedBooking): FamilyBookingSummary => ({
  id: facts.id,
  venueName: facts.venueName,
  familyName: facts.familyName,
  occasion: facts.occasion,
  status: facts.status,
  date: facts.date,
  hallName: facts.hallName,
  shiftName: facts.shiftName,
  startMinute: facts.startMinute,
  endMinute: facts.endMinute,
  access,
});

const HOUR_MS = 3_600_000;

/** The soonest function first, and one with no day yet last. */
const byDay = (a: FamilyBookingSummary, b: FamilyBookingSummary) =>
  (a.date ?? '9999').localeCompare(b.date ?? '9999');

/**
 * The family's page (P2a, decisions 922 to 925). Every call starts from the browser's proof of a
 * number and decides afresh, in the booking's venue, who that number is on the booking: so a
 * delegate the host removed, or a host number the venue corrected, is out on the next request.
 * A booking the number doesn't reach is the same 404 as one that doesn't exist.
 */
@Injectable()
export class FamilyPages {
  constructor(
    private readonly reach: FamilyReach,
    private readonly bookings: FamilyBookings,
    private readonly delegates: DelegatesRepository,
    private readonly guests: GuestBook,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** The number a proof was made for; anything else is told to prove it again. */
  phoneOf(token: string | undefined): string {
    return this.proofOf(token).phone;
  }

  /**
   * The number, for a proof made within the last `hours` (decision 955): what opens a family's
   * gifts asks for a code typed recently, not one a phone has carried all week.
   */
  freshPhoneOf(token: string | undefined, hours: number): string {
    const { phone, provedAt } = this.proofOf(token);

    if (this.clock.now().getTime() - provedAt.getTime() > hours * HOUR_MS) {
      throw new FamilyProofNotFreshError();
    }

    return phone;
  }

  private proofOf(token: string | undefined) {
    const proof =
      token === undefined
        ? null
        : readFamilySession(token, this.env.get('TICKET_SIGNING_SECRET'), this.clock.now());

    if (proof === null) {
      throw new FamilySessionNotValidError();
    }

    return proof;
  }

  async list(token: string | undefined): Promise<FamilyBookingList> {
    const phone = this.phoneOf(token);
    const pages: FamilyBookingSummary[] = [];

    // One venue at a time, each in its own context: a family has a handful of functions.
    for (const { id, organizationId } of await this.reach.bookingsOf(phone)) {
      const opened = await this.inVenue(organizationId, () => this.readable(id, phone));

      if (opened) {
        pages.push(summaryOf(opened));
      }
    }

    return { bookings: pages.toSorted(byDay) };
  }

  view(token: string | undefined, bookingId: string): Promise<FamilyBooking> {
    return this.open(this.phoneOf(token), bookingId, async (opened) => {
      const { facts, access, delegates } = opened;

      return {
        ...summaryOf(opened),
        plates: facts.plates,
        money: canDo(access, 'MONEY') ? await this.bookings.money(facts) : null,
        delegates: canDo(access, 'DELEGATES') ? delegates : null,
        headcount: await this.guests.headcount(facts),
      };
    });
  }

  /** Enters the booking's venue and runs `work` for a number that reaches it, or throws 404. */
  async open<Result>(
    phone: string,
    bookingId: string,
    work: (opened: OpenedBooking) => Promise<Result>,
  ): Promise<Result> {
    const organizationId = await this.bookings.venueOf(bookingId);

    if (!organizationId) {
      throw new FamilyBookingNotFoundError();
    }

    return this.inVenue(organizationId, async () => {
      const opened = await this.readable(bookingId, phone);

      if (!opened) {
        throw new FamilyBookingNotFoundError();
      }

      return work(opened);
    });
  }

  private inVenue<Result>(organizationId: string, work: () => Promise<Result>): Promise<Result> {
    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return work();
    });
  }

  private async readable(bookingId: string, phone: string): Promise<OpenedBooking | null> {
    const [facts, delegates] = await Promise.all([
      this.bookings.facts(bookingId),
      this.delegates.live(bookingId),
    ]);

    if (!facts || !isShownToFamily(facts.status)) {
      return null;
    }

    const access = accessOf({ familyPhone: facts.familyPhone }, asLive(delegates), phone);

    return access && { facts, access, delegates };
  }
}
