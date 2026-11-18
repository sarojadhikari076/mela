import { z } from 'zod';

/**
 * What can be switched off, platform-wide and per organisation (decision 493).
 * A switch nobody has touched is on, so a new feature isn't hidden by a missing row.
 */
export const FEATURES = [
  'sms',
  'boxOffice',
  'stripe',
  'khalti',
  'esewa',
  'discovery',
  'guestLists',
  'attendeeReports',
] as const;
export type Feature = (typeof FEATURES)[number];
export const featureSchema = z.enum(FEATURES);

export const featureSwitchesSchema = z.partialRecord(featureSchema, z.boolean());

/** Every switch as it applies to one organisation now: its override, else the platform's, else on. */
export const featureMapSchema = z.strictObject(
  Object.fromEntries(FEATURES.map((feature) => [feature, z.boolean()])) as Record<
    Feature,
    z.ZodBoolean
  >,
);

export type FeatureMap = z.infer<typeof featureMapSchema>;

/** Which switch each payment provider sits behind (decision 498). */
export const PROVIDER_FEATURES = { STRIPE: 'stripe', KHALTI: 'khalti', ESEWA: 'esewa' } as const;

export type FeatureSwitches = z.infer<typeof featureSwitchesSchema>;

/**
 * Whether buyers can pay online in a currency for this organisation now: rupees through Khalti or
 * eSewa, everything else through Stripe. The wallets stay switched off until Nepal's merchant
 * agreements exist, so a rupee event sells free tickets, at the door and through sellers until
 * then (launch scope, 18 Nov).
 */
export function sellsOnlineIn(currency: string, features: FeatureMap): boolean {
  return currency === 'NPR' ? features.khalti || features.esewa : features.stripe;
}
