import type { InvitedFunction, OccasionStatus } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { dayOf } from './occasion-rows.js';

/**
 * What an invitation shows of a function (ADR 0015), selected beside whatever names it: its own
 * name, kind, day and setting, the local level it is at, and a palace's name. Never its members,
 * guests, plan or money.
 */
export const INVITED_FUNCTION = {
  select: {
    kind: true,
    title: true,
    status: true,
    date: true,
    setting: true,
    localLevelId: true,
    ward: true,
    localLevel: { select: { nameEn: true, nameNe: true } },
    bookings: { select: { organization: { select: { name: true } } }, take: 1 },
  },
} satisfies Prisma.OccasionDefaultArgs;

export type InvitedFunctionRow = Prisma.OccasionGetPayload<typeof INVITED_FUNCTION>;

/** The function as a guest, or anyone with its public link, reads it. */
export function invitedFunctionOf(row: InvitedFunctionRow): InvitedFunction {
  return {
    name: row.title,
    kind: row.kind,
    date: dayOf(row.date),
    setting: row.setting,
    // Only a function at home says where it is: a palace's is the palace, and one undecided isn't.
    place:
      row.setting === 'HOME' && row.localLevelId !== null
        ? { localLevelId: row.localLevelId, ward: row.ward }
        : null,
    venueName: row.bookings[0]?.organization.name ?? null,
  };
}

/** A function as its invitation shows it, its state, and the local level it is at by name. */
export type InvitedFacts = {
  function: InvitedFunction;
  status: OccasionStatus;
  /** The place's local level in each language, for an email; null where `place` is. */
  localLevel: { en: string; ne: string } | null;
};

export function invitedFactsOf(row: InvitedFunctionRow): InvitedFacts {
  const invited = invitedFunctionOf(row);

  return {
    function: invited,
    status: row.status,
    localLevel:
      invited.place && row.localLevel
        ? { en: row.localLevel.nameEn, ne: row.localLevel.nameNe }
        : null,
  };
}
