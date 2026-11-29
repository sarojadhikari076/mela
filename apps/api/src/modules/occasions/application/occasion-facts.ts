import type { OccasionKind, OccasionSetting, OccasionStatus, Place } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  INVITED_FUNCTION,
  invitedFactsOf,
  type InvitedFacts,
} from '../infrastructure/invited-function.js';
import { dayOf } from '../infrastructure/occasion-rows.js';
import { OPEN_TO_FAMILY } from '../infrastructure/open-to-family.js';

/**
 * `occasion.changed`, written in the transaction of every change to a function's day, name or
 * state (decision 1121), so `hosts` makes a function at home's passes follow it, as `booking.changed`
 * does a palace's (decision 934). It carries no change of its own; the reader reads the function.
 */
export const OCCASION_CHANGED_TOPIC = 'occasion.changed';

export const occasionChangedSchema = z.object({ occasionId: z.uuid() });

/** A function no palace booking stands behind, as its guests and passes read it. */
export type UnbookedFunction = {
  id: string;
  kind: OccasionKind;
  title: string;
  status: OccasionStatus;
  date: string | null;
  setting: OccasionSetting;
  place: Place | null;
};

/**
 * What `hosts` reads of a function no venue booked (decision 1121): its kind, name, day, place and
 * state, by its id, for a caller that has already decided the function is theirs to reach (a
 * member, a household's link, the worker). A palace's function is read from its booking instead.
 * And any function as its invitations show it (ADR 0015).
 */
@Injectable()
export class OccasionFacts {
  constructor(private readonly prisma: PrismaService) {}

  async unbooked(id: string): Promise<UnbookedFunction | null> {
    const row = await this.prisma.occasion.findFirst({
      where: { id, bookings: { none: {} } },
      select: {
        id: true,
        kind: true,
        title: true,
        status: true,
        date: true,
        setting: true,
        localLevelId: true,
        ward: true,
      },
    });

    if (!row) {
      return null;
    }

    const { localLevelId, ward, date, ...facts } = row;

    return {
      ...facts,
      date: dayOf(date),
      place: localLevelId === null ? null : { localLevelId, ward },
    };
  }

  /**
   * A function as its invitation shows it (ADR 0015), by its id, for a caller that has already
   * decided it may reach it: a member, or the worker delivering a household's invitation. Null
   * for one gone, or a palace's no longer the family's to open (decision 1118).
   */
  async invited(id: string): Promise<InvitedFacts | null> {
    const row = await this.prisma.occasion.findFirst({
      where: { id, ...OPEN_TO_FAMILY },
      ...INVITED_FUNCTION,
    });

    return row && invitedFactsOf(row);
  }

  /** The same by its public invitation's code, which anyone with the link may read. */
  async invitedBy(code: string): Promise<InvitedFacts | null> {
    const row = await this.prisma.occasion.findFirst({
      where: { inviteCode: code, ...OPEN_TO_FAMILY },
      ...INVITED_FUNCTION,
    });

    return row && invitedFactsOf(row);
  }
}
