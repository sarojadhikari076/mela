import {
  MAX_HOUSEHOLDS,
  type FamilyGuests,
  type HouseholdInput,
  type HouseholdView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { LookupContacts } from '../../ticketing/index.js';
import { canDo } from '../domain/family-access.js';
import {
  FamilyNotAllowedError,
  GuestsNotTextedError,
  HouseholdLimitError,
  HouseholdNoPhoneError,
  HouseholdNotFoundError,
  InvitedBelowAnswerError,
} from '../domain/guest-errors.js';
import {
  HouseholdsRepository,
  type HouseholdFields,
} from '../infrastructure/households.repository.js';

import { FamilyPages } from './family-pages.js';
import { FunctionPasses } from './function-passes.js';
import { GuestBook } from './guest-book.js';
import { fromBooking, type GuestFunction } from './guest-function.js';
import { GuestTexts } from './guest-texts.js';

/**
 * The family's guest list (P2b, decisions 926 to 929), for any function (decision 1121): households
 * added, changed and removed by the host or a member with `GUESTS`, each sent its own link, free
 * from the family's phone, or texted on a palace's plan. Every change is one transaction under the
 * function's own lock. Each method runs with the function and its organisation entered, by
 * `onFamilyPage` for the family page's routes or `GuestFunctions` for a member's.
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
    private readonly prisma: OccasionPrismaService,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  /** The family page's way in: the host, or a delegate the host let see and invite the guests. */
  async onFamilyPage<Result>(
    credential: FamilyCredential,
    bookingId: string,
    work: (guestFunction: GuestFunction) => Promise<Result>,
  ): Promise<Result> {
    return this.pages.open(
      await this.pages.callerOf(credential),
      bookingId,
      ({ access, facts }) => {
        if (!canDo(access, 'GUESTS')) {
          throw new FamilyNotAllowedError();
        }

        return work(fromBooking(facts, this.tenant.organizationId));
      },
    );
  }

  async guests(guestFunction: GuestFunction): Promise<FamilyGuests> {
    return {
      headcount: await this.book.headcount(guestFunction),
      households: await this.book.viewsOf(await this.households.live(), guestFunction),
      canText: guestFunction.bookingId !== null,
    };
  }

  async add(guestFunction: GuestFunction, input: HouseholdInput): Promise<HouseholdView> {
    const fields = this.fieldsOf(input);
    const row = await this.prisma.client.$transaction(async (transaction) => {
      await this.households.lock(transaction, guestFunction.id);

      if ((await this.households.countLive(transaction)) >= MAX_HOUSEHOLDS) {
        throw new HouseholdLimitError();
      }

      return this.households.add(transaction, guestFunction.bookingId, fields);
    });

    return this.book.oneViewOf(row, guestFunction);
  }

  async change(
    guestFunction: GuestFunction,
    householdId: string,
    input: HouseholdInput,
  ): Promise<HouseholdView> {
    const fields = this.fieldsOf(input);
    const row = await this.prisma.client.$transaction(async (transaction) => {
      await this.households.lock(transaction, guestFunction.id);

      const household = await this.households.one(householdId, transaction);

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
    await this.passes.followInvited(row);

    return this.book.oneViewOf(row, guestFunction);
  }

  async remove(guestFunction: GuestFunction, householdId: string): Promise<void> {
    const household = await this.households.one(householdId);
    const removed = await this.prisma.client.$transaction(async (transaction) => {
      await this.households.lock(transaction, guestFunction.id);

      return this.households.remove(transaction, householdId, this.clock.now());
    });

    if (!removed || !household) {
      throw new HouseholdNotFoundError();
    }

    // A household no longer invited has no pass to the gate (P2c).
    await this.passes.withdraw(guestFunction.id, household);
  }

  /**
   * Texts the household its link, once a number; a second press sends nothing more. Only on a
   * palace's plan (decision 738): a function no venue booked shares its links from the family's
   * phone (decision 1121).
   */
  async text(guestFunction: GuestFunction, householdId: string): Promise<HouseholdView> {
    if (guestFunction.bookingId === null) {
      throw new GuestsNotTextedError();
    }

    const household = await this.households.one(householdId);

    if (!household) {
      throw new HouseholdNotFoundError();
    }

    if (household.phone === null) {
      throw new HouseholdNoPhoneError();
    }

    await this.texts.invite({
      organizationId: this.tenant.organizationId,
      bookingId: guestFunction.bookingId,
      householdId,
      phone: household.phone,
      family: guestFunction.familyName,
      link: this.book.linkOf(householdId),
    });
    await this.households.markTexted(householdId, this.clock.now());

    const texted = await this.households.one(householdId);

    return this.book.oneViewOf(texted ?? household, guestFunction);
  }

  /**
   * A mobile, if one is given, read as checkout reads one: a number Mela can text, as E.164. An
   * address, if one is given, in lower case, as the schema left it (ADR 0015).
   */
  private fieldsOf({ name, invited, phone, country, email }: HouseholdInput): HouseholdFields {
    const fields = { name, invited, email: email === '' ? null : email };

    if (phone === '') {
      return { ...fields, phone: null };
    }

    const contact = this.contacts.read({ phone, country });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    return { ...fields, phone: contact.phone };
  }
}
