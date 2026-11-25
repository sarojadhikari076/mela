import {
  DELEGATE_PERMISSIONS,
  FAMILY_BOOKING_STATUSES,
  MAX_DELEGATES,
  type BookingStatus,
  type DelegatePermission,
  type FamilyAccess,
  type OccasionPermission,
  type OccasionRole,
} from '@mela/contracts';

/** A delegate the host has not removed, as adding another is checked against them. */
export type LiveDelegate = {
  id: string;
  name: string;
  phone: string;
  permissions: readonly DelegatePermission[];
};

/** The booking's side of it: whose number the venue took down. */
export type HostedBooking = { familyPhone: string | null };

/** A number's live row on the booking's function, as `occasions` reads it (ADR 0013). */
export type FunctionMember = {
  role: OccasionRole;
  name: string;
  permissions: readonly OccasionPermission[];
};

const isDelegatePermission = (permission: OccasionPermission): permission is DelegatePermission =>
  (DELEGATE_PERMISSIONS as readonly OccasionPermission[]).includes(permission);

/**
 * Who a proved number is on a booking (decisions 924 and 1118): read from its function's live
 * member row, which the database keeps as the booking's number (the host, with every permission)
 * and the delegates the host added (with what the host chose). One function, asked on every
 * request, so a removed delegate or a corrected number is out at once (923).
 */
export function familyAccessOf(member: FunctionMember | null): FamilyAccess | null {
  if (member === null) {
    return null;
  }

  return member.role === 'HOST'
    ? { role: 'HOST', name: null, permissions: [...DELEGATE_PERMISSIONS] }
    : {
        role: 'DELEGATE',
        name: member.name,
        permissions: member.permissions.filter(isDelegatePermission),
      };
}

/**
 * A permission, or `DELEGATES`, which is the host's alone: a delegate can't add delegates, so every
 * way in traces back to the host's own choice.
 */
export type FamilyAbility = DelegatePermission | 'DELEGATES';

export function canDo(access: FamilyAccess, ability: FamilyAbility): boolean {
  if (ability === 'DELEGATES') {
    return access.role === 'HOST';
  }

  return access.permissions.includes(ability);
}

export type DelegateProblem = 'IS_HOST' | 'EXISTS' | 'LIMIT';

/** Why a number can't be added as a delegate, or null when it can. */
export function delegateProblem(
  booking: HostedBooking,
  live: readonly LiveDelegate[],
  phone: string,
): DelegateProblem | null {
  if (booking.familyPhone === phone) {
    return 'IS_HOST';
  }

  if (live.some((delegate) => delegate.phone === phone)) {
    return 'EXISTS';
  }

  return live.length >= MAX_DELEGATES ? 'LIMIT' : null;
}

/** Whether the family reads a booking in this state (`FAMILY_BOOKING_STATUSES`). */
export function isShownToFamily(status: BookingStatus): boolean {
  return (FAMILY_BOOKING_STATUSES as readonly BookingStatus[]).includes(status);
}
