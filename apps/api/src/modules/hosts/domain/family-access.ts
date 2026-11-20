import {
  DELEGATE_PERMISSIONS,
  MAX_DELEGATES,
  type BookingStatus,
  type DelegatePermission,
  type FamilyAccess,
} from '@mela/contracts';

/** A delegate the host has not removed, as access is decided from it. */
export type LiveDelegate = {
  id: string;
  name: string;
  phone: string;
  permissions: readonly DelegatePermission[];
};

/** The booking's side of it: whose number the venue took down. */
export type HostedBooking = { familyPhone: string | null };

/**
 * Who a proved number is on a booking (decision 924): its host, by the booking's own number, with
 * every permission; a delegate the host added, with what the host chose; or nobody. One function,
 * asked on every request, so a removed delegate or a corrected number is out at once (923).
 */
export function accessOf(
  booking: HostedBooking,
  delegates: readonly LiveDelegate[],
  phone: string,
): FamilyAccess | null {
  if (booking.familyPhone !== null && booking.familyPhone === phone) {
    return { role: 'HOST', name: null, permissions: [...DELEGATE_PERMISSIONS] };
  }

  const delegate = delegates.find((candidate) => candidate.phone === phone);

  return delegate
    ? { role: 'DELEGATE', name: delegate.name, permissions: [...delegate.permissions] }
    : null;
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

/**
 * The bookings a family reads: anything the venue has held for them. An enquiry is the venue's
 * lead, with no hall held and nothing to pay, so it isn't the family's yet.
 */
export const FAMILY_STATUSES = ['HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;

export function isShownToFamily(status: BookingStatus): boolean {
  return (FAMILY_STATUSES as readonly BookingStatus[]).includes(status);
}
