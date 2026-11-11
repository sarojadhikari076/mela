import type { StripeAccountState } from '../domain/payout-status.js';
import type { StripeRegion } from '../domain/stripe-region.js';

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

export type NewPayment = {
  checkoutId: string;
  accountId: string;
  amountMinor: number;
  platformFeeMinor: number;
  currency: string;
  description: string;
  /** Goes up whenever the price may have changed, so Stripe never hands back an older payment. */
  attempt: number;
};

export type PaymentState = {
  id: string;
  status: string;
  amountMinor: number;
  /** Given back so far, by us or from Stripe's own dashboard. */
  refundedMinor: number;
  checkoutId: string | null;
};

export type NewRefund = {
  /** Ours, which keys the call, so a retry can't refund twice. */
  refundId: string;
  accountId: string;
  paymentIntentId: string;
  amountMinor: number;
  refundApplicationFee: boolean;
  reason: 'requested_by_customer' | 'duplicate' | 'fraudulent' | null;
};

export type RefundState = {
  id: string;
  status: 'pending' | 'succeeded' | 'failed';
  failureReason: string | null;
};

/** The seam tests replace, so they never reach Stripe. Doc 14, decision 019 expects this too. */
export abstract class PaymentGateway {
  abstract get isConfigured(): boolean;
  abstract createAccount(account: NewStripeAccount): Promise<string>;
  abstract retrieveAccount(accountId: string): Promise<StripeAccountState>;
  abstract createOnboardingLink(accountId: string, urls: OnboardingUrls): Promise<string>;
  abstract verifyWebhook(rawBody: Buffer, signature: string): VerifiedWebhook;
  abstract get publishableKey(): string;
  abstract createPayment(payment: NewPayment): Promise<{ id: string; clientSecret: string }>;
  abstract retrievePayment(accountId: string, paymentIntentId: string): Promise<PaymentState>;
  abstract refundPayment(accountId: string, paymentIntentId: string): Promise<void>;
  /** Throws `RefundRefusedError` when Stripe says no. Anything else may be worth repeating. */
  abstract createRefund(refund: NewRefund): Promise<RefundState>;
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
