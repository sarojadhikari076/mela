import { z } from 'zod';

import { calendarDateSchema } from './bookings.js';
import { familyCodeRequestSchema } from './family.js';
import { orNull } from './nullable.js';
import { placeSchema, wardSchema } from './places.js';
import type { SaaitKind } from './saait.js';
import { singleLine } from './text.js';

/**
 * A family's function (doc 24, ADR 0013 as amended by decision 1105): `Occasion` in code, a
 * "function" on English screens and कार्यक्रम in Nepali. It belongs to its members, not to any
 * venue or vendor, and is reached with the family's proof of a number, as the family page is.
 */

/** What the function is. Kaj-kriya and shraddha are one kind, as families plan them alike. */
export const OCCASION_KINDS = [
  'WEDDING',
  'ENGAGEMENT',
  'BRATABANDHA',
  'PASNI',
  'BIRTHDAY',
  'PUJA',
  'MEMORIAL',
  'CORPORATE',
  'COLLEGE',
  'OTHER',
] as const;

export type OccasionKind = (typeof OCCASION_KINDS)[number];

export const OCCASION_STATUSES = ['PLANNING', 'DONE', 'CANCELLED'] as const;

export type OccasionStatus = (typeof OCCASION_STATUSES)[number];

/** Where it is held: at home, by local level and ward; at a venue; or not decided yet. */
export const OCCASION_SETTINGS = ['HOME', 'VENUE', 'UNDECIDED'] as const;

export type OccasionSetting = (typeof OCCASION_SETTINGS)[number];

/**
 * What a co-host may do beyond seeing the function (ADR 0013): the plan, the vendors, the money,
 * the guests, counting arrivals at the gate without the guest list, writing at the gift table, and
 * the sagun ledger. The host holds all of them.
 */
export const OCCASION_PERMISSIONS = [
  'PLAN',
  'VENDORS',
  'MONEY',
  'GUESTS',
  'GATE',
  'GIFT_TABLE',
  'GIFTS',
] as const;

export type OccasionPermission = (typeof OCCASION_PERMISSIONS)[number];

export const OCCASION_ROLES = ['HOST', 'COHOST'] as const;

export type OccasionRole = (typeof OCCASION_ROLES)[number];

/**
 * What a route asks of the member calling it: a permission; `VIEW`, which every member has; or
 * `MEMBERS`, the host's alone, so every way in traces back to the host's own choice.
 */
export const OCCASION_ABILITIES = [...OCCASION_PERMISSIONS, 'VIEW', 'MEMBERS'] as const;

export type OccasionAbility = (typeof OCCASION_ABILITIES)[number];

export type OccasionAccess = { role: OccasionRole; permissions: readonly OccasionPermission[] };

export function occasionCan(access: OccasionAccess, ability: OccasionAbility): boolean {
  if (ability === 'VIEW') {
    return true;
  }

  if (ability === 'MEMBERS') {
    return access.role === 'HOST';
  }

  return access.role === 'HOST' || access.permissions.includes(ability);
}

/** A family has a handful of functions a year; a number with more is a script. */
export const MAX_PLANNING_OCCASIONS = 20;
export const OCCASION_TITLE_MAX_LENGTH = 80;
export const MAX_GUEST_ESTIMATE = 10_000;
/**
 * Rs 100 crore in paisa. A wedding's budget can pass the Rs 2.14 crore a 32-bit integer of paisa
 * holds, so the column is a `bigint` (decision 1107); this keeps it within a JavaScript number.
 */
export const MAX_BUDGET_MINOR = 100_000_000_000;
/** Every amount on a function is in rupees, until a function is held outside Nepal. */
export const OCCASION_CURRENCY = 'NPR';

// ---- Ceremonies -------------------------------------------------------------------------------

/** The parts of a function, each with its own day, time and place. */
export const CEREMONY_KINDS = [
  'TILAK',
  'MEHENDI',
  'JANTI',
  'WEDDING',
  'RECEPTION',
  'ENGAGEMENT',
  'BRATABANDHA',
  'PASNI',
  'BIRTHDAY',
  'PUJA',
  'MEMORIAL',
  'FEAST',
  'EVENT',
  'OTHER',
] as const;

export type CeremonyKind = (typeof CEREMONY_KINDS)[number];

export const MAX_CEREMONIES = 12;
export const CEREMONY_NAME_MAX_LENGTH = 60;
export const CEREMONY_PLACE_MAX_LENGTH = 120;

/** A ceremony the kind suggests, and how many days from the function's own day it falls. */
export type CeremonyTemplate = { kind: CeremonyKind; dayOffset: number };

/**
 * The ceremonies each kind starts with (doc 24), all editable: a wedding's tilak two days before,
 * mehendi the day before, the janti and the wedding on the day, the reception the day after. A
 * bratabandha, pasni or puja has its feast the same day.
 */
export const CEREMONY_TEMPLATES: Readonly<Record<OccasionKind, readonly CeremonyTemplate[]>> = {
  WEDDING: [
    { kind: 'TILAK', dayOffset: -2 },
    { kind: 'MEHENDI', dayOffset: -1 },
    { kind: 'JANTI', dayOffset: 0 },
    { kind: 'WEDDING', dayOffset: 0 },
    { kind: 'RECEPTION', dayOffset: 1 },
  ],
  ENGAGEMENT: [{ kind: 'ENGAGEMENT', dayOffset: 0 }],
  BRATABANDHA: [
    { kind: 'BRATABANDHA', dayOffset: 0 },
    { kind: 'FEAST', dayOffset: 0 },
  ],
  PASNI: [
    { kind: 'PASNI', dayOffset: 0 },
    { kind: 'FEAST', dayOffset: 0 },
  ],
  BIRTHDAY: [{ kind: 'BIRTHDAY', dayOffset: 0 }],
  PUJA: [
    { kind: 'PUJA', dayOffset: 0 },
    { kind: 'FEAST', dayOffset: 0 },
  ],
  MEMORIAL: [{ kind: 'MEMORIAL', dayOffset: 0 }],
  CORPORATE: [{ kind: 'EVENT', dayOffset: 0 }],
  COLLEGE: [{ kind: 'EVENT', dayOffset: 0 }],
  OTHER: [{ kind: 'EVENT', dayOffset: 0 }],
};

/** The patro's list a kind's day is picked from, or null for a kind with no saait of its own. */
export const SAAIT_KIND_OF: Readonly<Record<OccasionKind, SaaitKind | null>> = {
  WEDDING: 'MARRIAGE',
  ENGAGEMENT: 'MARRIAGE',
  BRATABANDHA: 'BRATABANDHA',
  PASNI: 'PASNI',
  BIRTHDAY: null,
  PUJA: null,
  MEMORIAL: null,
  CORPORATE: null,
  COLLEGE: null,
  OTHER: null,
};

const MINUTES_IN_DAY = 1440;
const minuteSchema = z.int().min(0).max(MINUTES_IN_DAY);

/** A ceremony as the family writes it. `name` is their own words, required for `OTHER`. */
export const ceremonyInputSchema = z
  .strictObject({
    kind: z.enum(CEREMONY_KINDS),
    name: singleLine(CEREMONY_NAME_MAX_LENGTH).default(''),
    date: calendarDateSchema.nullable().default(null),
    startMinute: minuteSchema.nullable().default(null),
    endMinute: minuteSchema.nullable().default(null),
    place: singleLine(CEREMONY_PLACE_MAX_LENGTH).default(''),
  })
  .refine(({ kind, name }) => kind !== 'OTHER' || name !== '', {
    path: ['name'],
    message: 'Name this ceremony',
  })
  .refine(
    ({ startMinute, endMinute }) =>
      startMinute === null || endMinute === null || endMinute > startMinute,
    { path: ['endMinute'], message: 'End after it starts' },
  );

export type CeremonyInput = z.input<typeof ceremonyInputSchema>;
export type CeremonyValues = z.output<typeof ceremonyInputSchema>;

export const ceremonySchema = z.object({
  id: z.uuid(),
  kind: z.enum(CEREMONY_KINDS),
  /** The family's own name for it, or empty for the kind's own. */
  name: z.string(),
  date: orNull(calendarDateSchema),
  startMinute: orNull(minuteSchema),
  endMinute: orNull(minuteSchema),
  place: z.string(),
});

export type Ceremony = z.infer<typeof ceremonySchema>;

// ---- Starting and changing a function ---------------------------------------------------------

const occasionFields = {
  title: singleLine(OCCASION_TITLE_MAX_LENGTH).default(''),
  /** The function's own day, in Nepal's calendar written as AD, or null while it is not fixed. */
  date: calendarDateSchema.nullable().default(null),
  setting: z.enum(OCCASION_SETTINGS),
  place: placeSchema.nullable().default(null),
  guestEstimate: z.int().min(1).max(MAX_GUEST_ESTIMATE).nullable().default(null),
  budgetMinor: z.int().min(0).max(MAX_BUDGET_MINOR).nullable().default(null),
};

/** A function at home is somewhere: the local level is asked, the ward is the family's choice. */
type HomeHasPlaceArgs = { setting: OccasionSetting; place: unknown };

const homeHasPlace = (value: HomeHasPlaceArgs) =>
  value.setting !== 'HOME' || (value.place !== null && value.place !== undefined);

/** Starting a function takes a minute: the kind, the day, where, and if they like, the size. */
export const createOccasionSchema = z
  .strictObject({ kind: z.enum(OCCASION_KINDS), ...occasionFields })
  .refine(homeHasPlace, { path: ['place'], message: 'Choose where the home is' });

export type CreateOccasion = z.input<typeof createOccasionSchema>;
export type CreateOccasionValues = z.output<typeof createOccasionSchema>;

/** What may change after: anything but the kind, which shaped the ceremonies. */
export const updateOccasionSchema = z
  .strictObject({
    title: singleLine(OCCASION_TITLE_MAX_LENGTH).optional(),
    date: calendarDateSchema.nullable().optional(),
    setting: z.enum(OCCASION_SETTINGS).optional(),
    place: placeSchema.nullable().optional(),
    guestEstimate: z.int().min(1).max(MAX_GUEST_ESTIMATE).nullable().optional(),
    budgetMinor: z.int().min(0).max(MAX_BUDGET_MINOR).nullable().optional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'Change something');

export type UpdateOccasion = z.input<typeof updateOccasionSchema>;

/** Who the reader is on the function, and so what the screens show them. */
export const occasionAccessSchema = z.object({
  /** The reader's own member row, which tasks are given to. */
  memberId: z.uuid(),
  role: z.enum(OCCASION_ROLES),
  /** The name the host gave this co-host; empty for the host. */
  name: z.string(),
  permissions: z.array(z.enum(OCCASION_PERMISSIONS)),
});

export const occasionSummarySchema = z.object({
  id: z.uuid(),
  kind: z.enum(OCCASION_KINDS),
  /** The family's own title, or empty for the kind's name. */
  title: z.string(),
  status: z.enum(OCCASION_STATUSES),
  date: orNull(calendarDateSchema),
  setting: z.enum(OCCASION_SETTINGS),
  place: orNull(z.object({ localLevelId: z.int().positive(), ward: orNull(wardSchema) })),
  guestEstimate: orNull(z.int().min(1)),
  budgetMinor: orNull(z.int().min(0)),
  currency: z.literal(OCCASION_CURRENCY),
  /** A palace booking's function (decision 1112), whose day and place are the venue's to set. */
  venueBooked: z.boolean(),
  access: occasionAccessSchema,
});

export type OccasionSummary = z.infer<typeof occasionSummarySchema>;

export const occasionSchema = occasionSummarySchema.extend({
  ceremonies: z.array(ceremonySchema),
  createdAt: z.iso.datetime(),
});

export type Occasion = z.infer<typeof occasionSchema>;

/** A number's functions: the soonest first, a function with no day yet after, then the past. */
export const occasionListSchema = z.object({ occasions: z.array(occasionSummarySchema) });

export type OccasionList = z.infer<typeof occasionListSchema>;

// ---- Proving the number to start one ----------------------------------------------------------

/**
 * A mobile asks for a code to start a function with, so a family with no booking anywhere can
 * prove its number (decision 1107). The answer is the same for every number.
 */
export const occasionCodeRequestSchema = familyCodeRequestSchema.extend({
  /** Cloudflare's token, once Mela has a key; with none, any request passes. */
  botCheckToken: z.string().max(4096).optional(),
});

export type OccasionCodeRequest = z.infer<typeof occasionCodeRequestSchema>;

// ---- The saait finder -------------------------------------------------------------------------

/** How far ahead the finder looks at once. */
export const SAAIT_FINDER_MAX_DAYS = 400;

const DAY_MS = 86_400_000;

export const saaitFinderQuerySchema = z
  .strictObject({
    kind: z.enum(OCCASION_KINDS),
    from: calendarDateSchema,
    to: calendarDateSchema,
  })
  .refine(
    ({ from, to }) => {
      const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;

      return days >= 0 && days <= SAAIT_FINDER_MAX_DAYS;
    },
    { path: ['to'], message: `Look at most ${SAAIT_FINDER_MAX_DAYS} days ahead` },
  );

export type SaaitFinderQuery = z.infer<typeof saaitFinderQuerySchema>;

export const saaitFinderSchema = z.object({
  /** False when a year in the stretch has no list yet, so "no saait" can't be read as none. */
  known: z.boolean(),
  /** The kind's saait days in the stretch, in order; none for a kind the patro doesn't list. */
  dates: z.array(calendarDateSchema),
});

export type SaaitFinder = z.infer<typeof saaitFinderSchema>;
