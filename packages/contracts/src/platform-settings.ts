import { z } from 'zod';

import { SUPPORTED_CURRENCIES } from './currency.js';
import { featureSwitchesSchema } from './features.js';
import { MAX_IMAGES_PER_EVENT } from './media.js';
import { appVersionsSchema } from './native-apps.js';
import { orNull } from './nullable.js';
import { platformReasonTextSchema } from './platform.js';

/**
 * How far Mela trusts an organiser (decision 491). A new one starts `NEW`, with lower limits and
 * the longer payout hold; staff raise it. `TRUSTED` has the standard limits and may be advanced
 * money against sales (stream A).
 */
export const TRUST_LEVELS = ['NEW', 'STANDARD', 'TRUSTED'] as const;
export const trustLevelSchema = z.enum(TRUST_LEVELS);

const BASIS_POINTS = 10_000;

const currencySchema = z.enum(SUPPORTED_CURRENCIES);
const minorSchema = z.number().int().min(0).max(1_000_000_000);

/** Mela's fee on one ticket in one currency. The calculation is `@mela/pricing`'s. */
export const feeScheduleSchema = z.strictObject({
  percentBp: z.number().int().min(0).max(BASIS_POINTS),
  fixedMinor: minorSchema,
  capMinor: minorSchema,
});

/** What a buyer pays for tickets by SMS, at home and abroad (decision 453). */
export const smsFeesSchema = z.strictObject({ home: minorSchema, abroad: minorSchema });

/**
 * Every limit an organisation works within (decision 492). The ceiling is the hard maximum:
 * settings and overrides may lower it, never raise it, so a typo in the console can't open the
 * door the code closes. `NEW` and `STANDARD` are the defaults by trust level; `TRUSTED` has the
 * standard ones. B2 enforces them.
 */
export const ORGANIZATION_LIMITS = {
  eventsLive: { ceiling: 500, standard: 100, new: 3 },
  eventsTotal: { ceiling: 10_000, standard: 2_000, new: 20 },
  ticketTypesPerEvent: { ceiling: 300, standard: 150, new: 30 },
  teamMembers: { ceiling: 500, standard: 100, new: 10 },
  guestEmailsPerDay: { ceiling: 50_000, standard: 5_000, new: 300 },
  // A new organisation texts nobody until staff raise its trust level (decision 738).
  smsPerDay: { ceiling: 20_000, standard: 2_000, new: 0 },
  imagesPerEvent: { ceiling: MAX_IMAGES_PER_EVENT, standard: 100, new: 30 },
  boxOfficeSellers: { ceiling: 200, standard: 50, new: 5 },
} as const satisfies Record<string, { ceiling: number; standard: number; new: number }>;

/** In the order the organiser's Plan and limits page lists them. */
export const LIMIT_KEYS = [
  'eventsLive',
  'eventsTotal',
  'ticketTypesPerEvent',
  'teamMembers',
  'guestEmailsPerDay',
  'smsPerDay',
  'imagesPerEvent',
  'boxOfficeSellers',
] as const satisfies readonly (keyof typeof ORGANIZATION_LIMITS)[];

export type LimitKey = (typeof LIMIT_KEYS)[number];

/** Limits counted per day rather than as rows, each against a ledger of the day's use (B2). */
export const DAILY_LIMIT_KEYS = [
  'guestEmailsPerDay',
  'smsPerDay',
] as const satisfies readonly LimitKey[];

/** Limits that apply to each event separately, so an organisation has no single "used" for them. */
export const PER_EVENT_LIMIT_KEYS = [
  'ticketTypesPerEvent',
  'imagesPerEvent',
] as const satisfies readonly LimitKey[];

/**
 * Every limit a refusal can name: an organisation's, organisations per account, and a venue's
 * texts to one number in a day (decision 738), which no setting changes.
 */
export const REFUSABLE_LIMITS = [
  ...LIMIT_KEYS,
  'organizationsPerAccount',
  'textsToOneNumberPerDay',
] as const;
export type RefusableLimit = (typeof REFUSABLE_LIMITS)[number];

/**
 * What a `LIMIT_REACHED` problem carries in `meta` (B2): which limit, how much is used and the most
 * allowed, so the dashboard can say "You have 3 of 3 live events" in the person's language.
 */
export const limitReachedMetaSchema = z.object({
  limit: z.enum(REFUSABLE_LIMITS),
  used: z.number().int(),
  max: z.number().int(),
});

export type LimitReachedMeta = z.infer<typeof limitReachedMetaSchema>;

/** How the API names each limit in English; the dashboard has its own words in each language. */
export const LIMIT_LABELS: Record<RefusableLimit, string> = {
  eventsLive: 'live events',
  eventsTotal: 'events',
  ticketTypesPerEvent: 'tickets on one event',
  teamMembers: 'team members and open invitations',
  guestEmailsPerDay: 'guest emails a day',
  smsPerDay: 'texts a day',
  imagesPerEvent: 'images on one event',
  boxOfficeSellers: 'box office sellers',
  organizationsPerAccount: 'organisations on one account',
  textsToOneNumberPerDay: 'texts to one number a day',
};

/** How many organisations one account may own or join, which no organisation's policy changes. */
export const ORGANIZATIONS_PER_ACCOUNT = { ceiling: 50, standard: 5 } as const;

/** One schema per limit, from 0 to its ceiling. */
const limitShape = Object.fromEntries(
  LIMIT_KEYS.map((key) => [key, z.number().int().min(0).max(ORGANIZATION_LIMITS[key].ceiling)]),
) as Record<LimitKey, z.ZodNumber>;

/** A full set of limits, as a trust level's defaults are. */
export const limitValuesSchema = z.strictObject(limitShape);

/** Some limits, as an organisation's overrides are: what's missing comes from its trust level. */
export const limitOverridesSchema = limitValuesSchema.partial();

const limitDefaults = (level: 'new' | 'standard') =>
  Object.fromEntries(LIMIT_KEYS.map((key) => [key, ORGANIZATION_LIMITS[key][level]])) as Record<
    LimitKey,
    number
  >;

/** Fees and SMS prices set by staff, per currency. A currency left out keeps the code's default. */
export const feeSchedulesSettingSchema = z.partialRecord(currencySchema, feeScheduleSchema);
export const smsFeesSettingSchema = z.partialRecord(currencySchema, smsFeesSchema);

const holdDaysSchema = z.number().int().min(0).max(90);

/**
 * Every platform setting, each with its schema and the value it has until staff change it
 * (decision 490). The API reads them through `PlatformSettings`, which caches them briefly and
 * hears changes from every process over Redis. A key not here can't be stored, and a stored value
 * is parsed through its schema on the way in and on the way out.
 */
export const PLATFORM_SETTINGS = {
  'fees.schedules': { schema: feeSchedulesSettingSchema, default: {} },
  'fees.sms': { schema: smsFeesSettingSchema, default: {} },
  'limits.new': { schema: limitValuesSchema, default: limitDefaults('new') },
  'limits.standard': { schema: limitValuesSchema, default: limitDefaults('standard') },
  'limits.organizationsPerAccount': {
    schema: z.number().int().min(1).max(ORGANIZATIONS_PER_ACCOUNT.ceiling),
    default: ORGANIZATIONS_PER_ACCOUNT.standard,
  },
  features: { schema: featureSwitchesSchema, default: {} },
  /** Days after the event ends that a new organiser's money is held (stream A). */
  'payouts.holdDaysNew': { schema: holdDaysSchema, default: 7 },
  /** Days after payment that everyone else's is held (stream A). */
  'payouts.holdDaysStandard': { schema: holdDaysSchema, default: 2 },
  /**
   * The oldest version of each native app the API still serves (decision 975). Raised when an
   * answer an older app would misread changes; until then nothing is turned away.
   */
  'apps.minimumVersions': {
    schema: appVersionsSchema,
    default: { business: '0.0.0', mobile: '0.0.0' },
  },
  /** Nepal's entertainment tax, for slice 12's report (stream A). */
  'tax.entertainmentRateBp': {
    schema: z.number().int().min(0).max(BASIS_POINTS),
    default: 500,
  },
} as const satisfies Record<string, { schema: z.ZodType; default: unknown }>;

export type PlatformSettingKey = keyof typeof PLATFORM_SETTINGS;
export const PLATFORM_SETTING_KEYS = Object.keys(PLATFORM_SETTINGS) as PlatformSettingKey[];
export type PlatformSettingValue<Key extends PlatformSettingKey> = z.infer<
  (typeof PLATFORM_SETTINGS)[Key]['schema']
>;
export type PlatformSettingValues = { [Key in PlatformSettingKey]: PlatformSettingValue<Key> };

export const platformSettingKeySchema = z.enum(PLATFORM_SETTING_KEYS);

/** Every setting as the console reads it: its value now, its default and who changed it last. */
export const platformSettingSchema = z.object({
  key: platformSettingKeySchema,
  value: z.unknown(),
  default: z.unknown(),
  updatedAt: z.iso.datetime().nullable(),
  updatedByName: orNull(z.string()),
});

/** The value is checked against its key's schema by the API, which knows the key. */
export const updatePlatformSettingSchema = z.strictObject({
  value: z.unknown(),
  reason: platformReasonTextSchema,
});

export const platformSettingListSchema = z.object({ items: z.array(platformSettingSchema) });

export type PlatformSetting = z.infer<typeof platformSettingSchema>;
export type UpdatePlatformSetting = z.infer<typeof updatePlatformSettingSchema>;
export type PlatformSettingList = z.infer<typeof platformSettingListSchema>;
export type FeeScheduleValue = z.infer<typeof feeScheduleSchema>;
export type SmsFees = z.infer<typeof smsFeesSchema>;
export type TrustLevel = (typeof TRUST_LEVELS)[number];
export type LimitValues = z.infer<typeof limitValuesSchema>;
export type LimitOverrides = z.infer<typeof limitOverridesSchema>;
