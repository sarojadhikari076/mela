import type { PaymentProviderId } from '@mela/contracts';

/**
 * The providers an organiser can refund through. Rupee orders joined with the ledger (decision
 * 465): Khalti sends a whole payment back itself, and the rest is sent by Mela's staff.
 */
export const REFUNDING_PROVIDERS: readonly PaymentProviderId[] = ['STRIPE', 'KHALTI', 'ESEWA'];

export function refundsThrough(provider: string | null): boolean {
  return REFUNDING_PROVIDERS.some((known) => known === provider);
}
