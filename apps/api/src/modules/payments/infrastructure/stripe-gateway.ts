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
  type NewPayment,
  type NewStripeAccount,
  type OnboardingUrls,
  type PaymentState,
  type VerifiedWebhook,
} from './payment-gateway.js';

const ACCOUNT_INCLUDES = ['configuration.merchant', 'requirements'] as const;
const ACTIVE = 'active';
const CANCELED = 'canceled';
const SUCCEEDED = 'succeeded';
const PROCESSING = 'processing';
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

function isSnapshot(rawBody: Buffer): boolean {
  try {
    return (JSON.parse(rawBody.toString()) as { object?: unknown }).object === 'event';
  } catch {
    return false;
  }
}

function objectIdOf(object: object): string | null {
  const { id } = object as { id?: unknown };

  return typeof id === 'string' ? id : null;
}

@Injectable()
export class StripeGateway extends PaymentGateway {
  private readonly secretKey: string | undefined;
  private readonly webhookSecret: string | undefined;
  private readonly publishable: string | undefined;
  private readonly accountWebhookSecret: string | undefined;
  private readonly client: Stripe | null;

  constructor(env: EnvService) {
    super();
    this.secretKey = env.get('STRIPE_SECRET_KEY');
    this.webhookSecret = env.get('STRIPE_WEBHOOK_SECRET');
    this.client = this.secretKey ? new Stripe(this.secretKey) : null;
    this.publishable = env.get('STRIPE_PUBLISHABLE_KEY');
    this.accountWebhookSecret = env.get('STRIPE_ACCOUNT_WEBHOOK_SECRET');
  }

  get publishableKey(): string {
    if (!this.publishable) {
      throw new PaymentsNotConfiguredError();
    }

    return this.publishable;
  }

  /** Keyed on the checkout, so paying twice can't make two payments. Doc 07, section 4. */
  async createPayment(payment: NewPayment): Promise<{ id: string; clientSecret: string }> {
    const { checkoutId, accountId, amountMinor, platformFeeMinor, currency, attempt } = payment;
    const { id, client_secret: clientSecret } = await this.stripe.paymentIntents.create(
      {
        amount: amountMinor,
        currency: currency.toLowerCase(),
        application_fee_amount: platformFeeMinor,
        automatic_payment_methods: { enabled: true },
        description: payment.description,
        metadata: { checkoutId },
      },
      {
        stripeAccount: accountId,
        idempotencyKey: `checkout-payment-${checkoutId}-${String(attempt)}`,
      },
    );

    if (!clientSecret) {
      throw new Error(`Stripe gave no client secret for ${id}`);
    }

    return { id, clientSecret };
  }

  async retrievePayment(accountId: string, paymentIntentId: string): Promise<PaymentState> {
    const { id, status, amount, metadata } = await this.stripe.paymentIntents.retrieve(
      paymentIntentId,
      {},
      { stripeAccount: accountId },
    );

    return { id, status, amountMinor: amount, checkoutId: metadata.checkoutId ?? null };
  }

  /** Keyed on the payment, because a late payment is only ever given back once. */
  async refundPayment(accountId: string, paymentIntentId: string): Promise<void> {
    await this.stripe.refunds.create(
      { payment_intent: paymentIntentId, refund_application_fee: true },
      { stripeAccount: accountId, idempotencyKey: `late-refund-${paymentIntentId}` },
    );
  }

  async cancelPayment(accountId: string, paymentIntentId: string): Promise<boolean> {
    const { status } = await this.retrievePayment(accountId, paymentIntentId);

    if (status === CANCELED) {
      return true;
    }

    if (status === SUCCEEDED || status === PROCESSING) {
      return false;
    }

    try {
      await this.stripe.paymentIntents.cancel(
        paymentIntentId,
        {},
        { stripeAccount: accountId, idempotencyKey: `cancel-payment-${paymentIntentId}` },
      );

      return true;
    } catch (error) {
      // The buyer got there first, between the two calls.
      if (error instanceof Stripe.errors.StripeInvalidRequestError) {
        return false;
      }

      throw error;
    }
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
      // Payments are snapshot events from connected accounts. Account changes are thin events.
      if (isSnapshot(rawBody)) {
        const event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);

        return {
          id: event.id,
          type: event.type,
          accountId: event.account ?? null,
          objectId: objectIdOf(event.data.object),
        };
      }

      const { id, type, context } = this.stripe.parseEventNotification(
        rawBody,
        signature,
        this.accountWebhookSecret ?? this.webhookSecret,
      );

      // Account events arrive on the platform's endpoint, with the account as their context.
      return { id, type, accountId: context?.toString() ?? null, objectId: null };
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new WebhookSignatureInvalidError();
      }

      throw error;
    }
  }
}
