import type {
  BookingOccasion,
  BookingStatus,
  HouseholdInvitation,
  OccasionKind,
  OccasionStatus,
} from '@mela/contracts';

import { FUNCTIONS_ORGANIZATION_ID } from '#core/occasion-scope/functions-organization.js';

import type { FamilyBookingFacts } from '../../bookings/index.js';
import type { UnbookedFunction } from '../../occasions/index.js';

/**
 * A function as its guests, passes and household links read it, whoever's it is (decision 1121): a
 * palace booking's, in the booking's own words, or one no venue booked, put into the same words, so
 * the guest list, the answers and the passes work on both unchanged.
 */
export type GuestFunction = Pick<
  FamilyBookingFacts,
  | 'familyName'
  | 'occasion'
  | 'venueName'
  | 'status'
  | 'date'
  | 'hallName'
  | 'shiftName'
  | 'startMinute'
  | 'endMinute'
  | 'guaranteeDays'
> & {
  /** The function's id, which a palace booking's function shares with the booking (1105). */
  id: string;
  /** The palace booking behind it, or null for a function no venue booked. */
  bookingId: string | null;
  /** Where its passes are issued and its door runs: the venue's, or Mela's functions one. */
  organizationId: string;
  planned: HouseholdInvitation['planned'];
};

export function fromBooking(facts: FamilyBookingFacts, organizationId: string): GuestFunction {
  return {
    id: facts.id,
    bookingId: facts.id,
    organizationId,
    familyName: facts.familyName,
    occasion: facts.occasion,
    venueName: facts.venueName,
    status: facts.status,
    date: facts.date,
    hallName: facts.hallName,
    shiftName: facts.shiftName,
    startMinute: facts.startMinute,
    endMinute: facts.endMinute,
    guaranteeDays: facts.guaranteeDays,
    planned: null,
  };
}

/** A kind as a palace booking names it, for the event its passes are issued on. */
const AS_BOOKED: Record<OccasionKind, BookingOccasion> = {
  WEDDING: 'WEDDING',
  ENGAGEMENT: 'OTHER',
  BRATABANDHA: 'BRATABANDHA',
  PASNI: 'PASNI',
  BIRTHDAY: 'BIRTHDAY',
  PUJA: 'OTHER',
  MEMORIAL: 'OTHER',
  CORPORATE: 'CORPORATE',
  COLLEGE: 'OTHER',
  OTHER: 'OTHER',
};

/**
 * A function still being planned stands as a confirmed booking does: households answer until its
 * day, and its passes are due once it has one. Done is completed; called off is cancelled.
 */
const AS_BOOKING: Record<OccasionStatus, BookingStatus> = {
  PLANNING: 'CONFIRMED',
  DONE: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

export function fromOccasion(occasion: UnbookedFunction): GuestFunction {
  return {
    id: occasion.id,
    bookingId: null,
    organizationId: FUNCTIONS_ORGANIZATION_ID,
    familyName: occasion.title,
    occasion: AS_BOOKED[occasion.kind],
    venueName: '',
    status: AS_BOOKING[occasion.status],
    date: occasion.date,
    hallName: null,
    shiftName: null,
    startMinute: null,
    endMinute: null,
    // No venue needs a final count: households answer until the day.
    guaranteeDays: null,
    planned: { kind: occasion.kind, setting: occasion.setting, place: occasion.place },
  };
}
