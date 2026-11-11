import type { StripeAccountState } from '../domain/payout-status.js';
import type { StripeRegion } from '../domain/stripe-region.js';

import type { RefundState } from './payment-provider.js';

export type { RefundState };

export type NewStripeAccount = {
  organizationId: string;
  name: string;
  email: string;
  /** The closed account this one takes the place of, or null for an organisation's first. */
  replaces: string | null;
} & StripeRegion;

export type OnboardingUrls = { returnUrl: string; refreshUrl: string };

export type VerifiedWebhook = {
  id: string;
  type: string;
  accountId: string | null;
  objectId: string | null;
};

export type NewStripePayment = {
  checkoutId: string;
  accountId: string;
  amountMinor: number;
  platformFeeMinor: number;
  currency: string;
  description: string;
  /** Goes up whenever the price may have changed, so Stripe never hands back an older payment. */
  attempt: number;
};

export type StripePaymentState = {
  id: string;
  status: string;
  amountMinor: number;
  /** Given back so far, by us or from Stripe's own dashboard. */
  refundedMinor: number;
  checkoutId: string | null;
};

export type NewStripeRefund = {
  /** Ours, which keys the call, so a retry can't refund twice. */
  refundId: string;
  accountId: string;
  paymentIntentId: string;
  amountMinor: number;
  refundApplicationFee: boolean;
  reason: 'requested_by_customer' | 'duplicate' | 'fraudulent' | null;
};

/**
 * Stripe's own API: Connect accounts and their onboarding, webhooks, wallet domains and the payment
 * calls that `StripePayments` makes on checkout's behalf (decision 434). The seam tests replace,
 * so they never reach Stripe.
 */
export abstract class StripeApi {
  abstract get isConfigured(): boolean;
  abstract createAccount(account: NewStripeAccount): Promise<string>;
  abstract retrieveAccount(accountId: string): Promise<StripeAccountState>;
  abstract createOnboardingLink(accountId: string, urls: OnboardingUrls): Promise<string>;
  abstract verifyWebhook(rawBody: Buffer, signature: string): VerifiedWebhook;
  abstract get publishableKey(): string;
  abstract createPayment(payment: NewStripePayment): Promise<{ id: string; clientSecret: string }>;
  abstract retrievePayment(accountId: string, paymentIntentId: string): Promise<StripePaymentState>;
  abstract refundPayment(accountId: string, paymentIntentId: string): Promise<void>;
  /** Throws `RefundRefusedError` when Stripe says no. Anything else may be worth repeating. */
  abstract createRefund(refund: NewStripeRefund): Promise<RefundState>;
  abstract retrieveRefund(accountId: string, stripeRefundId: string): Promise<RefundState>;
  /** All of the fee given back so far. Stripe works out a partial refund's share itself. */
  abstract applicationFeeRefunded(accountId: string, paymentIntentId: string): Promise<number>;
  /** False when the money is already moving, so the payment can't be stopped. */
  abstract cancelPayment(accountId: string, paymentIntentId: string): Promise<boolean>;
  /**
   * Payments are direct charges, so Apple Pay and Google Pay only show on a domain registered on
   * the organiser's own account, not the platform's. Safe to repeat. True once both are active,
   * so a domain Stripe couldn't check yet is asked about again on the next refresh.
   */
  abstract registerWalletDomain(accountId: string, domain: string): Promise<boolean>;
}
