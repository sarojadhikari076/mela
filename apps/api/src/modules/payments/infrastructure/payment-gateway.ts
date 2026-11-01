import type { StripeAccountState } from '../domain/payout-status.js';

export type NewStripeAccount = { organizationId: string; name: string; email: string };

export type OnboardingUrls = { returnUrl: string; refreshUrl: string };

export type VerifiedWebhook = { id: string; type: string; accountId: string | null };

/** The seam tests replace, so they never reach Stripe. Doc 14, decision 019 expects this too. */
export abstract class PaymentGateway {
  abstract get isConfigured(): boolean;
  abstract createAccount(account: NewStripeAccount): Promise<string>;
  abstract retrieveAccount(accountId: string): Promise<StripeAccountState>;
  abstract createOnboardingLink(accountId: string, urls: OnboardingUrls): Promise<string>;
  abstract verifyWebhook(rawBody: Buffer, signature: string): VerifiedWebhook;
}
