import type { StripeAccountState } from '../domain/payout-status.js';

export type NewStripeAccount = { organizationId: string; name: string; email: string };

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
  /** Goes up when a payment is replaced, so Stripe doesn't hand back the cancelled one. */
  attempt: number;
};

export type PaymentState = {
  id: string;
  status: string;
  amountMinor: number;
  checkoutId: string | null;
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
  /** False when the money is already moving, so the payment can't be stopped. */
  abstract cancelPayment(accountId: string, paymentIntentId: string): Promise<boolean>;
}
