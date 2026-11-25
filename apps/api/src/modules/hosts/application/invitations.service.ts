import type { HouseholdInvitation } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { writeBuyerPush } from '../../notifications/index.js';
import {
  InvitationNotFoundError,
  RsvpAboveInvitedError,
  RsvpClosedError,
} from '../domain/guest-errors.js';
import { verifyInvite } from '../domain/invite-token.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

import { FunctionPasses } from './function-passes.js';
import { FunctionReads } from './function-reads.js';
import { GuestBook } from './guest-book.js';
import type { GuestFunction } from './guest-function.js';
import { GuestFunctions } from './guest-functions.js';

type Opened = { facts: GuestFunction; household: HouseholdRow };

/**
 * A household's side of its invitation (P2b, decision 927): its own link opens the function's
 * where and when, and its answer, a count, with no code and no account. The key is checked before
 * the database is asked, and every failure is one 404. Nothing else of the family's is shown.
 */
@Injectable()
export class Invitations {
  constructor(
    private readonly prisma: OccasionPrismaService,
    private readonly households: HouseholdsRepository,
    private readonly functions: GuestFunctions,
    private readonly book: GuestBook,
    private readonly passes: FunctionPasses,
    private readonly reads: FunctionReads,
    private readonly occasion: OccasionContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /**
   * A pass due but not made yet, because the booking was confirmed before the worker reached it
   * or issuing failed when they answered, is made when the household opens its link: it is the
   * one place a pass is shown (decision 935).
   */
  view(householdId: string, key: string | undefined): Promise<HouseholdInvitation> {
    return this.open(householdId, key, async ({ facts, household }) => {
      await this.passes.issueIfDue(facts, household);

      return this.invitationOf({
        facts,
        household: (await this.households.one(household.id)) ?? household,
      });
    });
  }

  /** Up to those invited, until the guarantee deadline; then the family is told directly. */
  answer(
    householdId: string,
    key: string | undefined,
    count: number,
  ): Promise<HouseholdInvitation> {
    return this.open(householdId, key, async ({ facts, household }) => {
      if (!this.book.windowOf(facts).isOpen) {
        throw new RsvpClosedError();
      }

      if (count > household.invited) {
        throw new RsvpAboveInvitedError();
      }

      // The answer and its host's push in Mela in one transaction (decision 1050).
      await this.prisma.client.$transaction(async (transaction) => {
        if (await this.households.answer(transaction, household.id, count, this.clock.now())) {
          await writeBuyerPush(transaction, {
            kind: 'HOUSEHOLD_ANSWERED',
            // The function's id, which a palace's shares with its booking (decision 1121).
            bookingId: facts.id,
            householdId: household.id,
          });
        }
      });

      const answered = { ...household, rsvpCount: count, rsvpAt: this.clock.now() };

      // A household coming to a confirmed booking gets its pass for the gate now (P2c).
      await this.passes.issueIfDue(facts, answered);

      return this.invitationOf({
        facts,
        household: (await this.households.one(household.id)) ?? answered,
      });
    });
  }

  private async open<Result>(
    householdId: string,
    key: string | undefined,
    work: (opened: Opened) => Promise<Result>,
  ): Promise<Result> {
    const isSigned =
      key !== undefined && verifyInvite(householdId, key, this.env.get('TICKET_SIGNING_SECRET'));
    const occasionId = isSigned ? (await this.households.locate(householdId))?.occasionId : null;

    if (!occasionId) {
      throw new InvitationNotFoundError();
    }

    return this.cls.run(async () => {
      const facts = await this.functions.enter(occasionId);

      // The link is the household's own way in: its function, with nobody on it (decision 1120).
      this.occasion.enterFunction(occasionId);

      const household = facts && (await this.households.one(householdId));

      if (!facts || !household) {
        throw new InvitationNotFoundError();
      }

      return work({ facts, household });
    });
  }

  private async invitationOf({ facts, household }: Opened): Promise<HouseholdInvitation> {
    const { guaranteeBy, isOpen } = this.book.windowOf(facts);
    // Only for a function still to happen: a cancelled booking's passes are revoked (decision 934).
    const pass =
      facts.status === 'CONFIRMED' && (household.rsvpCount ?? 0) > 0
        ? await this.reads.passOf(household)
        : null;

    return {
      householdName: household.name,
      invited: household.invited,
      familyName: facts.familyName,
      occasion: facts.occasion,
      venueName: facts.venueName,
      date: facts.date,
      hallName: facts.hallName,
      shiftName: facts.shiftName,
      startMinute: facts.startMinute,
      endMinute: facts.endMinute,
      rsvp: household.rsvpCount,
      isOpen,
      guaranteeBy,
      planned: facts.planned,
      pass,
    };
  }
}
