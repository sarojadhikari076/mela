import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';

import { EnvService } from '../../../core/config/env.service.js';
import {
  PaymentsNotConfiguredError,
  WebhookSignatureInvalidError,
} from '../domain/payment-errors.js';
import type { StripeAccountState } from '../domain/payout-status.js';
import {
  PaymentGateway,
  type NewStripeAccount,
  type OnboardingUrls,
  type VerifiedWebhook,
} from './payment-gateway.js';

const ACCOUNT_INCLUDES = ['configuration.merchant', 'requirements'] as const;
const ACTIVE = 'active';
/** Requirements Stripe will act on, as opposed to ones that are only coming up one day. */
const DUE_STATUSES = new Set(['currently_due', 'past_due']);

type AccountFields = Pick<Stripe.V2.Core.Account, 'configuration' | 'requirements'>;

export function toAccountState({ configuration, requirements }: AccountFields): StripeAccountState {
  const capabilities = configuration?.merchant?.capabilities;

  return {
    chargesEnabled: capabilities?.card_payments?.status === ACTIVE,
    payoutsEnabled: capabilities?.stripe_balance?.payouts?.status === ACTIVE,
    detailsDue: (requirements?.entries ?? []).some(({ minimum_deadline: { status } }) =>
      DUE_STATUSES.has(status),
    ),
  };
}

@Injectable()
export class StripeGateway extends PaymentGateway {
  private readonly secretKey: string | undefined;
  private readonly webhookSecret: string | undefined;
  private readonly client: Stripe | null;

  constructor(env: EnvService) {
    super();
    this.secretKey = env.get('STRIPE_SECRET_KEY');
    this.webhookSecret = env.get('STRIPE_WEBHOOK_SECRET');
    this.client = this.secretKey ? new Stripe(this.secretKey) : null;
  }

  get isConfigured(): boolean {
    return this.client !== null;
  }

  private get stripe(): Stripe {
    if (!this.client) {
      throw new PaymentsNotConfiguredError();
    }

    return this.client;
  }

  /** Keyed on the organisation, so a double click can't leave a second account at Stripe. */
  async createAccount({ organizationId, name, email }: NewStripeAccount): Promise<string> {
    const { id } = await this.stripe.v2.core.accounts.create(
      {
        contact_email: email,
        display_name: name,
        dashboard: 'full',
        identity: { country: 'gb' },
        configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
        defaults: {
          currency: 'gbp',
          responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' },
        },
      },
      { idempotencyKey: `connect-account-${organizationId}` },
    );

    return id;
  }

  async retrieveAccount(accountId: string): Promise<StripeAccountState> {
    return toAccountState(
      await this.stripe.v2.core.accounts.retrieve(accountId, { include: [...ACCOUNT_INCLUDES] }),
    );
  }

  async createOnboardingLink(
    accountId: string,
    { returnUrl, refreshUrl }: OnboardingUrls,
  ): Promise<string> {
    const { url } = await this.stripe.v2.core.accountLinks.create({
      account: accountId,
      use_case: {
        type: 'account_onboarding',
        account_onboarding: {
          return_url: returnUrl,
          refresh_url: refreshUrl,
        },
      },
    });

    return url;
  }

  verifyWebhook(rawBody: Buffer, signature: string): VerifiedWebhook {
    if (!this.webhookSecret) {
      throw new PaymentsNotConfiguredError();
    }

    try {
      const { id, type, context } = this.stripe.parseEventNotification(
        rawBody,
        signature,
        this.webhookSecret,
      );

      // Account events arrive on the platform's endpoint, with the account as their context.
      return { id, type, accountId: context?.toString() ?? null };
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new WebhookSignatureInvalidError();
      }

      throw error;
    }
  }
}
