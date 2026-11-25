/**
 * The words a function is described in (doc 24, ADR 0013), apart from `occasions.ts` so the family
 * pack's contracts can name them without importing the whole of it (decision 1121).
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
