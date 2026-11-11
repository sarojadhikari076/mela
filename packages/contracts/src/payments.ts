import { z } from 'zod';

/**
 * Who can take a buyer's money (decision 434). Stripe takes it into the organiser's own account;
 * Khalti and eSewa, for rupees, into Mela's (decisions 427, 436 and 437). The database holds the
 * same list, and a buyer is offered them in this order.
 */
export const PAYMENT_PROVIDERS = ['STRIPE', 'KHALTI', 'ESEWA'] as const;

export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number];

/** Each as buyers, organisers and support know it, spelled as the provider spells itself. */
export const PAYMENT_PROVIDER_NAMES: Record<PaymentProviderId, string> = {
  STRIPE: 'Stripe',
  KHALTI: 'Khalti',
  ESEWA: 'eSewa',
};

/** Which provider took an order's money, and its own id for the payment, for support to look up. */
export const paymentSummarySchema = z.object({
  provider: z.enum(PAYMENT_PROVIDERS),
  reference: z.string(),
});

export type PaymentSummary = z.infer<typeof paymentSummarySchema>;

export const PAYOUT_STATUSES = [
  'NOT_CONNECTED',
  'ACTION_NEEDED',
  'IN_REVIEW',
  'ACTIVE',
  /** Closed by the organiser, or Mela disconnected. Connecting again makes a new account. */
  'DISCONNECTED',
] as const;

export const payoutAccountSchema = z.object({
  status: z.enum(PAYOUT_STATUSES),
  /** Active accounts can still owe Stripe something, with a deadline before it stops them. */
  detailsDue: z.boolean(),
  /** False when this server has no Stripe keys, so nothing can be connected yet. */
  isAvailable: z.boolean(),
  /**
   * False when Stripe doesn't pay out in the organisation's currency: rupees, which Nepal's wallets
   * will (doc 12, Phase N). Nothing can be connected, and a paid event in it can't go on sale.
   */
  isOffered: z.boolean(),
});

export const onboardingLinkSchema = z.object({ url: z.url() });

export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];
export type PayoutAccount = z.infer<typeof payoutAccountSchema>;
export type OnboardingLink = z.infer<typeof onboardingLinkSchema>;
