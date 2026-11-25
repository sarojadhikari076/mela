import type {
  DelegateView,
  FamilyAccess,
  FamilyBookingList,
  FamilyBookingSummary,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { FamilyProofs } from '#core/family-proof/family-proofs.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import {
  OccasionMemberLookup,
  type OccasionMemberAccess,
} from '#core/occasion-scope/occasion-members.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { FamilyBookings, type FamilyBookingFacts } from '../../bookings/index.js';
import { familyAccessOf, isShownToFamily } from '../domain/family-access.js';
import { FamilyBookingNotFoundError, FamilyProofNotFreshError } from '../domain/host-errors.js';
import { DelegatesRepository } from '../infrastructure/delegates.repository.js';

import { FamilyReach } from './family-reach.js';

/** A booking a proved number may read, with who the reader is on it. */
export type OpenedBooking = {
  facts: FamilyBookingFacts;
  access: FamilyAccess;
  delegates: DelegateView[];
};

/** Who the reader is on the booking's function, as the occasion client's context holds it. */
type Readable = OpenedBooking & { member: OccasionMemberAccess };

export const summaryOf = ({ facts, access }: OpenedBooking): FamilyBookingSummary => ({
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
 * The family's way in (P2a, decisions 922 to 925). Every call starts from the browser's proof of a
 * number and decides afresh who that number is on the booking, from its function's live members
 * (decision 1118): so a delegate the host removed, or a host number the venue corrected, is out on
 * the next request.
 * A booking the number doesn't reach is the same 404 as one that doesn't exist. Access alone, so
 * `gifts` reaches it through `FamilyAccessModule` without the guests and their passes (decision
 * 914); the page itself is `FamilyView`.
 */
@Injectable()
export class FamilyPages {
  constructor(
    private readonly reach: FamilyReach,
    private readonly bookings: FamilyBookings,
    private readonly delegates: DelegatesRepository,
    private readonly members: OccasionMemberLookup,
    private readonly occasion: OccasionContext,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly proofs: FamilyProofs,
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
    return this.proofs.read(token);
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

  /**
   * Enters the booking's venue and its function, and runs `work` for a number that reaches it, or
   * throws 404. In both, so the venue's rows (the booking, its passes) are read by the tenant
   * client and the family's own (its gifts, its page from abroad) by the occasion client, which
   * no venue route has (decision 1119).
   */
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
      const readable = await this.readable(bookingId, phone);

      if (!readable) {
        throw new FamilyBookingNotFoundError();
      }

      const { member, ...opened } = readable;

      this.occasion.enterProof(phone);
      this.occasion.enter(bookingId, member);

      return work(opened);
    });
  }

  private inVenue<Result>(organizationId: string, work: () => Promise<Result>): Promise<Result> {
    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return work();
    });
  }

  /**
   * The booking, while the family may see it, for a number live on its function, which shares the
   * booking's id (decision 1105). Its status is still the booking's: a hold that lapsed back to an
   * enquiry keeps its function, but isn't the family's to open.
   */
  private async readable(bookingId: string, phone: string): Promise<Readable | null> {
    const [facts, member, delegates] = await Promise.all([
      this.bookings.facts(bookingId),
      this.members.liveMember(bookingId, phone),
      this.delegates.live(bookingId),
    ]);
    const access = familyAccessOf(member);

    if (!facts || !isShownToFamily(facts.status) || !access || !member) {
      return null;
    }

    return { facts, access, delegates, member };
  }
}
