import { z } from 'zod';

import { BOOKING_OCCASIONS, calendarDateSchema } from './bookings.js';
import { orNull } from './nullable.js';
import { OCCASION_KINDS, OCCASION_SETTINGS } from './occasion-kinds.js';
import { phoneSchema, SMS_COUNTRY_CODES } from './phone.js';
import { placeSchema } from './places.js';
import { optionalEmailInput, singleLine } from './text.js';

/**
 * A family's guests (doc 22, "The family pack"; P2b, decisions 926 to 929): households, each one
 * invitation with how many it invites, and each household's answer, a count. The venue reads the
 * counts and never a name or a number (rule 4).
 */

/** A big wedding invites a few hundred households; past this it is a list for another tool. */
export const MAX_HOUSEHOLDS = 600;
/** People one invitation can bring: a joint family, not a coach party. */
export const MAX_INVITED = 30;
export const HOUSEHOLD_NAME_MAX_LENGTH = 80;

/** The header a household's browser sends its invitation's key in, from the link's fragment. */
export const INVITE_TOKEN_HEADER = 'x-invite-token';

const householdName = singleLine(HOUSEHOLD_NAME_MAX_LENGTH).min(1, 'Enter the household’s name');
const invited = z.int().min(1, 'Invite at least one person').max(MAX_INVITED);

/**
 * A household as the host or a delegate with `GUESTS` adds or changes it. A mobile and an address
 * are optional: Mela sends the invitation to whichever reaches them (ADR 0015), and a household
 * with neither is sent its link from the family's phone.
 */
export const householdInputSchema = z.strictObject({
  name: householdName,
  invited,
  /** Blank when the family has no number for them. */
  phone: z.union([z.literal(''), phoneSchema]),
  country: z.enum(SMS_COUNTRY_CODES),
  /** Blank when the family has no address for them. Optional for an older client. */
  email: optionalEmailInput().default(''),
});

/**
 * How Mela delivered a household its invitation (ADR 0015): to the guest's own Mela account, with a
 * push, when an account has proved its mobile or address; else by email; else by text.
 */
export const INVITATION_CHANNELS = ['APP', 'EMAIL', 'SMS'] as const;

export type InvitationChannel = (typeof INVITATION_CHANNELS)[number];

export const householdSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  invited: z.int(),
  /** E.164, or null. */
  phone: orNull(z.string()),
  /** Lower case, or null. */
  email: orNull(z.string()),
  /** How many said they are coming, and when; null until the household answers. */
  rsvp: orNull(z.object({ count: z.int(), at: z.iso.datetime() })),
  /** When Mela texted the invitation to this number; null if never. */
  textedAt: orNull(z.iso.datetime()),
  /** When Mela sent the invitation, and how (ADR 0015); null until the family sends it. */
  sent: orNull(z.object({ at: z.iso.datetime(), via: z.enum(INVITATION_CHANNELS) })),
  /**
   * Whether Mela can send it its invitation now (decision 1133): an account proved its mobile or
   * address, it has an address, or the function is a palace's, which texts. Else the family shares
   * its link from their own phone.
   */
  reachable: z.boolean(),
  /** Whether the household has its pass for the gate yet (P2c). */
  hasPass: z.boolean(),
  /** The household's own link, to share from the family's phone. */
  link: z.string(),
  /** The contact it was invited from (decision 1126), so a picker shows it as invited; or null. */
  contactId: orNull(z.uuid()),
});

/**
 * The expected headcount (P2b): the sum of the households' answers, beside those yet to answer and
 * how many they invite, and the day the venue needs the final count (decision 706's rule). The
 * same figures are all the venue reads (rule 4).
 */
export const headcountSchema = z.object({
  households: z.int(),
  invited: z.int(),
  answered: z.int(),
  /** The expected headcount: the people the households said are coming. */
  coming: z.int(),
  /** Households that haven't answered, and the people they invite. */
  awaiting: z.int(),
  awaitingInvited: z.int(),
  /** The last day an answer may change; null when the booking's terms don't say. */
  guaranteeBy: orNull(calendarDateSchema),
  /** Whether households may still answer or change their answer. */
  isOpen: z.boolean(),
  /** People the door has let in on the households' passes (P2c); null before there are any. */
  arrived: orNull(z.int()),
});

export const familyGuestsSchema = z.object({
  headcount: headcountSchema,
  households: z.array(householdSchema),
  /**
   * Whether Mela texts a household its link, on the venue's SMS plan (decision 738). A function no
   * venue booked shares its links from the family's phone (decision 1121).
   */
  canText: z.boolean(),
});

/** What a household's link opens: the invitation, and its answer so far. No code, no account. */
export const householdInvitationSchema = z.object({
  householdName: z.string(),
  invited: z.int(),
  familyName: z.string(),
  occasion: z.enum(BOOKING_OCCASIONS),
  venueName: z.string(),
  date: orNull(calendarDateSchema),
  hallName: orNull(z.string()),
  shiftName: orNull(z.string()),
  startMinute: orNull(z.int()),
  endMinute: orNull(z.int()),
  rsvp: orNull(z.int()),
  isOpen: z.boolean(),
  guaranteeBy: orNull(calendarDateSchema),
  /**
   * A function no palace booking stands behind (decision 1121): its kind, and where it is, a home's
   * local level and ward or none. Null for a palace's, which the venue's fields above describe.
   */
  planned: orNull(
    z.object({
      kind: z.enum(OCCASION_KINDS),
      setting: z.enum(OCCASION_SETTINGS),
      place: orNull(placeSchema),
    }),
  ),
  /**
   * The household's pass for the gate (P2c): its QR, its code for a damaged screen, and how many
   * it lets in. Null until they say some are coming and the booking is confirmed.
   */
  pass: orNull(z.object({ qrSvg: z.string(), code: z.string(), admits: z.int() })),
});

export const rsvpInputSchema = z.strictObject({
  count: z.int().min(0).max(MAX_INVITED),
});

export type HouseholdInput = z.infer<typeof householdInputSchema>;
export type HouseholdView = z.infer<typeof householdSchema>;
export type Headcount = z.infer<typeof headcountSchema>;
export type FamilyGuests = z.infer<typeof familyGuestsSchema>;
export type HouseholdInvitation = z.infer<typeof householdInvitationSchema>;
export type RsvpInput = z.infer<typeof rsvpInputSchema>;
