import {
  OCCASION_CURRENCY,
  OCCASION_PERMISSIONS,
  type Ceremony,
  type OccasionPermission,
  type OccasionRole,
  type OccasionSummary,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';

export type OccasionRow = Prisma.OccasionGetPayload<object> & { venueBooked?: boolean };
export type CeremonyRow = Prisma.CeremonyGetPayload<object>;

/** A `@db.Date` as the calendar day it holds. */
export const dayOf = (date: Date | null): string | null =>
  date === null ? null : date.toISOString().slice(0, 10);

/** A calendar day as the `@db.Date` Prisma writes. */
export const dateOf = (day: string | null): Date | null =>
  day === null ? null : new Date(`${day}T00:00:00Z`);

export type MemberAccess = {
  id: string;
  role: OccasionRole;
  name: string;
  permissions: readonly OccasionPermission[];
};

/** The host holds every permission, whatever the row lists (ADR 0013). */
export const permissionsOf = ({ role, permissions }: Pick<MemberAccess, 'role' | 'permissions'>) =>
  role === 'HOST' ? [...OCCASION_PERMISSIONS] : [...permissions];

const accessOf = (member: MemberAccess) => ({
  memberId: member.id,
  role: member.role,
  name: member.name,
  permissions: permissionsOf(member),
});

export function toOccasionSummary(row: OccasionRow, member: MemberAccess): OccasionSummary {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    status: row.status,
    date: dayOf(row.date),
    setting: row.setting,
    place: row.localLevelId === null ? null : { localLevelId: row.localLevelId, ward: row.ward },
    guestEstimate: row.guestEstimate,
    // A bigint column, within a JavaScript number by the schema's own cap (decision 1107), and
    // the money's, so only a member with `MONEY` sees it (decision 1113).
    budgetMinor:
      row.budgetMinor === null || !permissionsOf(member).includes('MONEY')
        ? null
        : Number(row.budgetMinor),
    currency: OCCASION_CURRENCY,
    venueBooked: row.venueBooked ?? false,
    access: accessOf(member),
  };
}

export function toCeremony(row: CeremonyRow): Ceremony {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    date: dayOf(row.date),
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    place: row.place,
  };
}
