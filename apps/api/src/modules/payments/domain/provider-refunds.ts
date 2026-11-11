import type { PaymentProviderId } from '@mela/contracts';

/**
 * The providers an organiser can refund through (decision 436). Khalti waits for rupee payouts:
 * its refund API has no idempotency key, so a refund sent again could go twice, and what Mela keeps
 * of a refunded rupee order is a payout question.
 */
export const REFUNDING_PROVIDERS: readonly PaymentProviderId[] = ['STRIPE'];

export function refundsThrough(provider: string | null): boolean {
  return REFUNDING_PROVIDERS.some((known) => known === provider);
}
