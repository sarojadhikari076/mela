import { z } from 'zod';

import { SUPPORTED_CURRENCIES } from './currency.js';
import { featureMapSchema, featureSwitchesSchema } from './features.js';
import { orNull } from './nullable.js';
import {
  feeScheduleSchema,
  LIMIT_KEYS,
  limitOverridesSchema,
  trustLevelSchema,
} from './platform-settings.js';
import { platformReasonTextSchema } from './platform.js';

const currencySchema = z.enum(SUPPORTED_CURRENCIES);

const reasonSchema = platformReasonTextSchema;

/** How long a payout waits, overriding the trust level's (stream A reads it). */
const payoutHoldDaysSchema = z.number().int().min(0).max(90);

/** The most Mela may advance against sales, per currency, in minor units (stream A reads it). */
export const advanceLimitsSchema = z.partialRecord(
  currencySchema,
  z.number().int().min(0).max(1_000_000_000),
);

/** Where an organisation's fee in one currency came from, which the console shows beside it. */
export const FEE_SOURCES = ['OVERRIDE', 'PLATFORM', 'DEFAULT'] as const;

/**
 * One organisation's terms with Mela (decision 491). Overrides are partial: a limit or a feature
 * left out follows the trust level and the platform's settings.
 */
export const organizationPolicySchema = z.object({
  trustLevel: trustLevelSchema,
  limitOverrides: limitOverridesSchema,
  featureOverrides: featureSwitchesSchema,
  payoutHoldDays: payoutHoldDaysSchema.nullable(),
  advanceLimits: advanceLimitsSchema,
  updatedAt: z.iso.datetime().nullable(),
});

/** Staff change one part at a time, and say why. */
export const updateOrganizationPolicySchema = z
  .strictObject({
    trustLevel: trustLevelSchema.optional(),
    limitOverrides: limitOverridesSchema.optional(),
    featureOverrides: featureSwitchesSchema.optional(),
    payoutHoldDays: payoutHoldDaysSchema.nullable().optional(),
    advanceLimits: advanceLimitsSchema.optional(),
    reason: reasonSchema,
  })
  .refine(({ reason: _reason, ...change }) => Object.keys(change).length > 0, 'Change something');

export const FEE_OVERRIDE_STATES = ['ACTIVE', 'SCHEDULED', 'ENDED'] as const;

/** A negotiated fee for one organisation in one currency, for a stretch of time (decision 494). */
export const feeOverrideSchema = feeScheduleSchema.extend({
  id: z.uuid(),
  currency: currencySchema,
  validFrom: z.iso.datetime(),
  validTo: z.iso.datetime().nullable(),
  state: z.enum(FEE_OVERRIDE_STATES),
  reason: z.string(),
  createdByName: z.string(),
  createdAt: z.iso.datetime(),
});

export const createFeeOverrideSchema = feeScheduleSchema
  .extend({
    currency: currencySchema,
    /** Now, when left out. A start in the past is refused: an override never reaches back. */
    validFrom: z.iso.datetime().optional(),
    validTo: orNull(z.iso.datetime()).optional(),
    reason: reasonSchema,
  })
  .refine(
    ({ validFrom, validTo }) =>
      validTo === undefined || validTo === null || validFrom === undefined || validTo > validFrom,
    { path: ['validTo'], message: 'End it after it starts' },
  );

/** One currency's fee as an organisation is charged it now. */
export const effectiveFeeSchema = feeScheduleSchema.extend({
  currency: currencySchema,
  source: z.enum(FEE_SOURCES),
});

/** The console's Policy panel: the policy, what it resolves to, and every fee override. */
export const platformOrganizationPolicySchema = z.object({
  policy: organizationPolicySchema,
  fees: z.array(effectiveFeeSchema),
  feeOverrides: z.array(feeOverrideSchema),
  /** The hold this organisation's payouts get now, from its override or its trust level. */
  payoutHoldDays: z.number().int(),
  /** Every switch as it applies now: its override, else the platform's, else on. */
  features: featureMapSchema,
  /** Each limit as it applies now, and how much of it is used (null for a per-event one). */
  limits: z.array(
    z.object({
      key: z.enum(LIMIT_KEYS),
      limit: z.number().int(),
      used: z.number().int().nullable(),
    }),
  ),
});

/**
 * What an organiser sees of their own terms. B1 has the fees, which the dashboard's price
 * previews use so they match what checkout charges.
 */
export const organizationPlanSchema = z.object({
  trustLevel: trustLevelSchema,
  fees: z.array(effectiveFeeSchema),
  /**
   * Each limit and how much of it is used: today's for a daily one, null for one that applies to
   * each event separately (decision 496).
   */
  limits: z.array(
    z.object({
      key: z.enum(LIMIT_KEYS),
      limit: z.number().int(),
      used: z.number().int().nullable(),
    }),
  ),
});

/** Mela's standard fees and SMS prices, which the storefront's pricing page quotes. */
export const publicFeesSchema = z.object({
  fees: z.array(feeScheduleSchema.extend({ currency: currencySchema })),
  sms: z.array(
    z.object({
      currency: currencySchema,
      home: z.number().int(),
      abroad: z.number().int(),
    }),
  ),
});

export type OrganizationPolicy = z.infer<typeof organizationPolicySchema>;
export type UpdateOrganizationPolicy = z.infer<typeof updateOrganizationPolicySchema>;
export type FeeOverride = z.infer<typeof feeOverrideSchema>;
export type FeeOverrideState = (typeof FEE_OVERRIDE_STATES)[number];
export type CreateFeeOverride = z.infer<typeof createFeeOverrideSchema>;
export type EffectiveFee = z.infer<typeof effectiveFeeSchema>;
export type FeeSource = (typeof FEE_SOURCES)[number];
export type PlatformOrganizationPolicy = z.infer<typeof platformOrganizationPolicySchema>;
export type OrganizationPlan = z.infer<typeof organizationPlanSchema>;
export type PublicFees = z.infer<typeof publicFeesSchema>;
export type AdvanceLimits = z.infer<typeof advanceLimitsSchema>;
