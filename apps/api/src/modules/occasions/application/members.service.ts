import {
  COHOSTS_ADDED_A_DAY,
  MAX_COHOSTS,
  isUuid,
  type NewOccasionMember,
  type OccasionMember,
  type OccasionMemberChange,
  type OccasionMemberList,
} from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { Clock } from '#core/time/clock.js';

import { LookupContacts } from '../../ticketing/index.js';
import {
  HostStaysError,
  MembersOnFamilyPageError,
  MemberDailyLimitError,
  MemberExistsError,
  MemberLimitError,
  MemberNotFoundError,
} from '../domain/member-errors.js';
import { MembersRepository, type MemberRow } from '../infrastructure/members.repository.js';
import { permissionsOf } from '../infrastructure/occasion-rows.js';
import { OccasionsRepository } from '../infrastructure/occasions.repository.js';
import { PlanRepository } from '../infrastructure/plan.repository.js';

/** Nepal is five hours forty-five ahead of UTC, all year. */
const NEPAL_OFFSET = '+05:45';

const toMember = (row: MemberRow): OccasionMember => ({
  id: row.id,
  role: row.role,
  name: row.name,
  phone: row.phone,
  permissions: permissionsOf(row),
  addedAt: row.createdAt.toISOString(),
});

/**
 * The people a function belongs to (K1.2, ADR 0013 as amended by decision 1105). Only the host
 * adds, changes or removes co-hosts, so every way in traces back to the host's choice; a co-host
 * may leave. Each add is one transaction under the function's own lock, so two adds can't pass
 * the limit of ten, and a host adds twenty a day at most across their functions (decision 1109).
 */
@Injectable()
export class MembersService {
  constructor(
    private readonly members: MembersRepository,
    private readonly occasions: OccasionsRepository,
    private readonly plan: PlanRepository,
    private readonly contacts: LookupContacts,
    private readonly context: OccasionContext,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<OccasionMemberList> {
    return { members: (await this.members.list()).map(toMember) };
  }

  async add(input: NewOccasionMember): Promise<OccasionMember> {
    await this.assertOwnMembers();

    const contact = this.contacts.read({ phone: input.phone, country: input.country });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    const startOfDay = new Date(`${dateInNepal(this.clock.now())}T00:00:00${NEPAL_OFFSET}`);

    return toMember(
      // The host's lock, then the function's: the day's cap is the host's across functions.
      await this.members.inLock(this.context.phone, async (transaction) => {
        if (
          (await this.members.addedByHostSince(transaction, this.context.phone, startOfDay)) >=
          COHOSTS_ADDED_A_DAY
        ) {
          throw new MemberDailyLimitError();
        }

        const live = await this.members.liveIn(transaction);

        if (live.some(({ phone }) => phone === contact.phone)) {
          throw new MemberExistsError();
        }

        if (live.filter(({ role }) => role === 'COHOST').length >= MAX_COHOSTS) {
          throw new MemberLimitError();
        }

        return this.members.add(transaction, {
          name: input.name,
          phone: contact.phone,
          permissions: input.permissions,
        });
      }),
    );
  }

  async change(memberId: string, change: OccasionMemberChange): Promise<OccasionMember> {
    await this.assertOwnMembers();

    const member = await this.cohost(memberId);

    return toMember(await this.members.change(member.id, change));
  }

  async remove(memberId: string): Promise<void> {
    await this.assertOwnMembers();

    const member = await this.cohost(memberId);

    await this.members.remove(member.id, this.clock.now());
    await this.plan.unassign(member.id);
  }

  /** A co-host taking themselves off; the host can't leave their own function. */
  async leave(): Promise<void> {
    const { id, role } = this.context.member;

    if (role === 'HOST') {
      throw new HostStaysError();
    }

    await this.assertOwnMembers();
    await this.members.remove(id, this.clock.now());
    await this.plan.unassign(id);
  }

  /** A live co-host of this function, or 404; the host is never changed through here. */
  private async cohost(memberId: string): Promise<MemberRow> {
    const member = isUuid(memberId) ? await this.members.find(memberId) : null;

    if (!member) {
      throw new MemberNotFoundError();
    }

    if (member.role === 'HOST') {
      throw new HostStaysError();
    }

    return member;
  }

  /**
   * A palace booking's function mirrors the family page's delegates one way (decision 1112), so
   * changing its people here wouldn't reach the page that decides what they open: the family
   * page manages them (decision 1113).
   */
  private async assertOwnMembers(): Promise<void> {
    const { occasion } = await this.occasions.current();

    if (occasion.venueBooked === true) {
      throw new MembersOnFamilyPageError();
    }
  }
}
