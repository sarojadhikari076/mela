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

/**
 * How an order was paid, as its buyer's ticket page says it (decision 866): a card through Stripe
 * (Apple Pay and Google Pay are cards there), a wallet, or at the box office in cash, by QR or by
 * card. A free order and a guest's have nothing to say.
 */
export const PAID_WITH = ['CARD', 'KHALTI', 'ESEWA', 'CASH', 'QR'] as const;

export type PaidWith = (typeof PAID_WITH)[number];

type PaymentColumns = { paymentProvider: string | null; doorPayment: string | null };

const BY_PROVIDER: Record<string, PaidWith> = { STRIPE: 'CARD', KHALTI: 'KHALTI', ESEWA: 'ESEWA' };
const AT_THE_DOOR: Record<string, PaidWith> = { CASH: 'CASH', QR: 'QR', CARD: 'CARD' };

/** The order's own columns, read once: a box office sale has no provider, an online one no door. */
export function paidWithOf({ paymentProvider, doorPayment }: PaymentColumns): PaidWith | null {
  return (
    (doorPayment === null ? undefined : AT_THE_DOOR[doorPayment]) ??
    (paymentProvider === null ? undefined : BY_PROVIDER[paymentProvider]) ??
    null
  );
}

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
