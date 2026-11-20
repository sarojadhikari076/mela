import {
  MAX_HOUSEHOLDS,
  type FamilyGuests,
  type HouseholdInput,
  type HouseholdView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { LookupContacts } from '../../ticketing/index.js';
import { canDo } from '../domain/family-access.js';
import {
  FamilyNotAllowedError,
  HouseholdLimitError,
  HouseholdNoPhoneError,
  HouseholdNotFoundError,
  InvitedBelowAnswerError,
} from '../domain/guest-errors.js';
import {
  HouseholdsRepository,
  type HouseholdFields,
} from '../infrastructure/households.repository.js';

import { FamilyPages, type OpenedBooking } from './family-pages.js';
import { FunctionPasses } from './function-passes.js';
import { GuestBook } from './guest-book.js';
import { GuestTexts } from './guest-texts.js';

/**
 * The family's guest list (P2b, decisions 926 to 929): households added, changed and removed by
 * the host or a delegate with `GUESTS`, each sent its own link, free from the family's phone or
 * texted on the venue's plan. Every change is one transaction under the booking's own lock.
 */
@Injectable()
export class Households {
  constructor(
    private readonly pages: FamilyPages,
    private readonly book: GuestBook,
    private readonly households: HouseholdsRepository,
    private readonly texts: GuestTexts,
    private readonly passes: FunctionPasses,
    private readonly contacts: LookupContacts,
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  guests(token: string | undefined, bookingId: string): Promise<FamilyGuests> {
    return this.withGuests(token, bookingId, async ({ facts }) => ({
      headcount: await this.book.headcount(facts),
      households: (await this.households.live(facts.id)).map((row) => this.book.viewOf(row)),
    }));
  }

  add(token: string | undefined, bookingId: string, input: HouseholdInput): Promise<HouseholdView> {
    return this.withGuests(token, bookingId, async () => {
      const fields = this.fieldsOf(input);
      const row = await this.prisma.client.$transaction(async (transaction) => {
        await this.households.lock(transaction, bookingId);

        if ((await this.households.countLive(transaction, bookingId)) >= MAX_HOUSEHOLDS) {
          throw new HouseholdLimitError();
        }

        return this.households.add(transaction, bookingId, fields);
      });

      return this.book.viewOf(row);
    });
  }

  change(
    token: string | undefined,
    bookingId: string,
    householdId: string,
    input: HouseholdInput,
  ): Promise<HouseholdView> {
    return this.withGuests(token, bookingId, async () => {
      const fields = this.fieldsOf(input);
      const row = await this.prisma.client.$transaction(async (transaction) => {
        await this.households.lock(transaction, bookingId);

        const household = await this.households.one(bookingId, householdId, transaction);

        if (!household) {
          throw new HouseholdNotFoundError();
        }

        // Their answer stands: the family can't invite fewer than said they are coming.
        if (household.rsvpCount !== null && household.rsvpCount > fields.invited) {
          throw new InvitedBelowAnswerError();
        }

        return this.households.change(transaction, householdId, fields);
      });

      // A pass already issued admits who the household now invites (P2c).
      await this.passes.follow(row);

      return this.book.viewOf(row);
    });
  }

  remove(token: string | undefined, bookingId: string, householdId: string): Promise<void> {
    return this.withGuests(token, bookingId, async () => {
      const household = await this.households.one(bookingId, householdId);
      const removed = await this.prisma.client.$transaction(async (transaction) => {
        await this.households.lock(transaction, bookingId);

        return this.households.remove(transaction, bookingId, householdId, this.clock.now());
      });

      if (!removed || !household) {
        throw new HouseholdNotFoundError();
      }

      // A household no longer invited has no pass to the gate (P2c).
      await this.passes.withdraw(bookingId, household);
    });
  }

  /** Texts the household its link, once a number; a second press sends nothing more. */
  text(token: string | undefined, bookingId: string, householdId: string): Promise<HouseholdView> {
    return this.withGuests(token, bookingId, async ({ facts }) => {
      const household = await this.households.one(bookingId, householdId);

      if (!household) {
        throw new HouseholdNotFoundError();
      }

      if (household.phone === null) {
        throw new HouseholdNoPhoneError();
      }

      await this.texts.invite({
        organizationId: this.tenant.organizationId,
        bookingId,
        householdId,
        phone: household.phone,
        family: facts.familyName,
        link: this.book.linkOf(householdId),
      });
      await this.households.markTexted(householdId, this.clock.now());

      const texted = await this.households.one(bookingId, householdId);

      return this.book.viewOf(texted ?? household);
    });
  }

  /**
   * Every pass still due: for a booking confirmed after its households answered, which then get
   * theirs on their links (P2c).
   */
  issuePasses(token: string | undefined, bookingId: string): Promise<FamilyGuests> {
    return this.withGuests(token, bookingId, async ({ facts }) => {
      await this.passes.issueDue(facts);

      return {
        headcount: await this.book.headcount(facts),
        households: (await this.households.live(facts.id)).map((row) => this.book.viewOf(row)),
      };
    });
  }

  /** The host, or a delegate the host let see and invite the guests. */
  private withGuests<Result>(
    token: string | undefined,
    bookingId: string,
    work: (opened: OpenedBooking) => Promise<Result>,
  ): Promise<Result> {
    return this.pages.open(this.pages.phoneOf(token), bookingId, (opened) => {
      if (!canDo(opened.access, 'GUESTS')) {
        throw new FamilyNotAllowedError();
      }

      return work(opened);
    });
  }

  /** A mobile, if one is given, read as checkout reads one: a number Mela can text, as E.164. */
  private fieldsOf({ name, invited, phone, country }: HouseholdInput): HouseholdFields {
    if (phone === '') {
      return { name, invited, phone: null };
    }

    const contact = this.contacts.read({ phone, country });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    return { name, invited, phone: contact.phone };
  }
}
