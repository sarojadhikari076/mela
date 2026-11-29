import { orNull, type SendInvitations, type SentInvitations } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';
import { writeOutboxEventOnceIn } from '#core/outbox/outbox.js';

import { OccasionNotPlanningError } from '../../occasions/index.js';
import { HouseholdNotFoundError } from '../domain/guest-errors.js';
import {
  HouseholdsRepository,
  type HouseholdRow,
} from '../infrastructure/households.repository.js';

import type { GuestFunction } from './guest-function.js';
import { HouseholdReach } from './household-reach.js';

/** Written once for each household the family sends, which the worker delivers (ADR 0015). */
export const HOUSEHOLD_INVITATION_TOPIC = 'household.invitation';

/**
 * Which household, and when it was last sent as the family pressed Send, or null if never: the
 * worker delivers only while that still stands, so a retried job sends nothing twice. By id alone.
 */
export const householdInvitationSchema = z.object({
  occasionId: z.uuid(),
  householdId: z.uuid(),
  sentAfter: orNull(z.iso.datetime()),
});

export type HouseholdInvitationEvent = z.infer<typeof householdInvitationSchema>;

/**
 * One send of one household: a second press before it is delivered writes nothing more, and a
 * mobile or address corrected since, or a send after the last was delivered, is a new one.
 */
const sendKeyOf = ({ id, invitedAt, phone, email }: HouseholdRow) =>
  `household-invitation:${id}:${invitedAt?.toISOString() ?? 'first'}:${phone ?? ''}:${email ?? ''}`;

/**
 * "Send invitations" (ADR 0015): each household the family names, or every one not sent yet, is
 * queued for the worker, which delivers its own link by the best way Mela has to reach it. One
 * Mela has no way to reach is counted, not queued, by the worker's own rule: neither a mobile nor
 * an address, or a mobile alone at a function that doesn't text and that no account proved. The
 * family shares its link itself. Runs with the function in context, as the guest list's other
 * routes do.
 */
@Injectable()
export class InvitationSends {
  constructor(
    private readonly households: HouseholdsRepository,
    private readonly reach: HouseholdReach,
    private readonly prisma: OccasionPrismaService,
  ) {}

  async send(
    guestFunction: GuestFunction,
    { householdIds }: SendInvitations,
  ): Promise<SentInvitations> {
    // Done or called off: nobody is invited to it any more.
    if (guestFunction.status === 'COMPLETED' || guestFunction.status === 'CANCELLED') {
      throw new OccasionNotPlanningError();
    }

    const live = await this.households.live();
    const chosen =
      householdIds === undefined
        ? live.filter(({ invitedAt }) => invitedAt === null)
        : this.named(live, householdIds);
    const channels = await this.reach.channels(chosen, guestFunction);
    const reachable = chosen.filter(({ id }) => channels.get(id) !== null);

    await this.prisma.client.$transaction(async (transaction) => {
      for (const household of reachable) {
        await writeOutboxEventOnceIn(
          transaction,
          sendKeyOf(household),
          HOUSEHOLD_INVITATION_TOPIC,
          {
            occasionId: guestFunction.id,
            householdId: household.id,
            sentAfter: household.invitedAt?.toISOString() ?? null,
          } satisfies HouseholdInvitationEvent,
        );
      }
    });

    return { queued: reachable.length, unreachable: chosen.length - reachable.length };
  }

  /** Each one named, the function's own and still invited, or a 404 as for one that isn't. */
  private named(live: readonly HouseholdRow[], ids: readonly string[]): HouseholdRow[] {
    const byId = new Map(live.map((household) => [household.id, household]));

    return [...new Set(ids)].map((id) => {
      const household = byId.get(id);

      if (!household) {
        throw new HouseholdNotFoundError();
      }

      return household;
    });
  }
}
