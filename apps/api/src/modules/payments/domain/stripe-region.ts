import type { CurrencyCode } from '@mela/contracts';

/** Where a Stripe account opens, and what it settles in, in Stripe's own lower case. */
export type StripeRegion = { country: 'gb' | 'au'; currency: 'gbp' | 'aud' };

/**
 * The Stripe account an organisation selling in each currency opens (decision 433): in the country
 * that pays out in it, so ticket money reaches the organiser's own bank without a conversion they
 * never chose. Null for rupees: Stripe doesn't settle in Nepal, so Nepal's wallets will pay out
 * instead (doc 12, Phase N), and until then a paid rupee event can't go on sale.
 */
const STRIPE_REGIONS: Readonly<Record<CurrencyCode, StripeRegion | null>> = {
  GBP: { country: 'gb', currency: 'gbp' },
  AUD: { country: 'au', currency: 'aud' },
  NPR: null,
};

export function stripeRegion(currency: CurrencyCode): StripeRegion | null {
  return STRIPE_REGIONS[currency];
}
