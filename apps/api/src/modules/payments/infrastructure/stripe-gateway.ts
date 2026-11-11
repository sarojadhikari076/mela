import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';

import {
  PaymentsNotConfiguredError,
  RefundRefusedError,
  WebhookSignatureInvalidError,
} from '../domain/payment-errors.js';
import type { StripeAccountState } from '../domain/payout-status.js';

import {
  StripeApi,
  type NewStripePayment,
  type NewStripeRefund,
  type NewStripeAccount,
  type OnboardingUrls,
  type StripePaymentState,
  type RefundState,
  type VerifiedWebhook,
} from './stripe-api.js';

const ACCOUNT_INCLUDES = ['configuration.merchant', 'requirements'] as const;
const ACTIVE = 'active';
const CANCELED = 'canceled';
const SUCCEEDED = 'succeeded';
const PROCESSING = 'processing';
/** Requirements Stripe will act on, as opposed to ones that are only coming up one day. */
const DUE_STATUSES = new Set(['currently_due', 'past_due']);

/** Accounts v2 events about an account name it as their related object. */
const relatedAccountSchema = z.object({ type: z.literal('v2.core.account'), id: z.string() });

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

const SETTLED_REFUNDS: Partial<Record<string, RefundState['status']>> = {
  succeeded: 'succeeded',
  failed: 'failed',
  canceled: 'failed',
};

function toRefundState({ id, status, failure_reason: reason }: Stripe.Refund): RefundState {
  return {
    id,
    // `requires_action` and anything new are still waiting on someone.
    status: SETTLED_REFUNDS[status ?? ''] ?? 'pending',
    failureReason: reason ?? null,
  };
}

function isWalletReady({ apple_pay: apple, google_pay: google }: Stripe.PaymentMethodDomain) {
  return apple.status === ACTIVE && google.status === ACTIVE;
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
export class StripeGateway extends StripeApi {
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
  async createPayment(payment: NewStripePayment): Promise<{ id: string; clientSecret: string }> {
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

  async retrievePayment(accountId: string, paymentIntentId: string): Promise<StripePaymentState> {
    const payment = await this.stripe.paymentIntents.retrieve(
      paymentIntentId,
      { expand: ['latest_charge'] },
      { stripeAccount: accountId },
    );
    const charge = typeof payment.latest_charge === 'object' ? payment.latest_charge : null;

    return {
      id: payment.id,
      status: payment.status,
      amountMinor: payment.amount,
      refundedMinor: charge?.amount_refunded ?? 0,
      checkoutId: payment.metadata.checkoutId ?? null,
    };
  }

  /** Keyed on the payment, because a late payment is only ever given back once. */
  async refundPayment(accountId: string, paymentIntentId: string): Promise<void> {
    await this.stripe.refunds.create(
      { payment_intent: paymentIntentId, refund_application_fee: true },
      { stripeAccount: accountId, idempotencyKey: `late-refund-${paymentIntentId}` },
    );
  }

  async createRefund(refund: NewStripeRefund): Promise<RefundState> {
    const { refundId, accountId, paymentIntentId, amountMinor, reason } = refund;

    try {
      return toRefundState(
        await this.stripe.refunds.create(
          {
            payment_intent: paymentIntentId,
            amount: amountMinor,
            refund_application_fee: refund.refundApplicationFee,
            metadata: { refundId },
            ...(reason && { reason }),
          },
          { stripeAccount: accountId, idempotencyKey: `refund-${refundId}` },
        ),
      );
    } catch (error) {
      // Includes a balance too low to pay it, which Stripe sends as a request error. A permission
      // error is as final: the account has disconnected, and no retry will be let through.
      if (
        error instanceof Stripe.errors.StripeInvalidRequestError ||
        error instanceof Stripe.errors.StripePermissionError
      ) {
        throw new RefundRefusedError(error.message);
      }

      throw error;
    }
  }

  async retrieveRefund(accountId: string, stripeRefundId: string): Promise<RefundState> {
    return toRefundState(
      await this.stripe.refunds.retrieve(stripeRefundId, {}, { stripeAccount: accountId }),
    );
  }

  /** The charge is the connected account's, and the fee on it is the platform's. */
  async applicationFeeRefunded(accountId: string, paymentIntentId: string): Promise<number> {
    const { latest_charge: charge } = await this.stripe.paymentIntents.retrieve(
      paymentIntentId,
      { expand: ['latest_charge'] },
      { stripeAccount: accountId },
    );
    const fee = typeof charge === 'object' ? charge?.application_fee : null;

    if (!fee) {
      return 0;
    }

    const { amount_refunded: refunded } = await this.stripe.applicationFees.retrieve(
      typeof fee === 'string' ? fee : fee.id,
    );

    return refunded;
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

  async registerWalletDomain(accountId: string, domain: string): Promise<boolean> {
    const options = { stripeAccount: accountId };
    const {
      data: [existing],
    } = await this.stripe.paymentMethodDomains.list({ domain_name: domain, limit: 1 }, options);
    // Created before the domain was ready, so Stripe is asked to check it again.
    const found = existing
      ? isWalletReady(existing)
        ? existing
        : await this.stripe.paymentMethodDomains.validate(existing.id, {}, options)
      : await this.stripe.paymentMethodDomains.create(
          { domain_name: domain, enabled: true },
          { ...options, idempotencyKey: `wallet-domain-${accountId}-${domain}` },
        );

    return isWalletReady(found);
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

  /**
   * Keyed on the organisation, so a double click can't leave a second account at Stripe, and on
   * the account being replaced, so connecting again after a disconnect is a new request. Without
   * that, Stripe answers the reconnect from memory with the account that was just closed.
   */
  async createAccount({
    organizationId,
    name,
    email,
    replaces,
    country,
    currency,
  }: NewStripeAccount): Promise<string> {
    const { id } = await this.stripe.v2.core.accounts.create(
      {
        contact_email: email,
        display_name: name,
        dashboard: 'full',
        identity: { country },
        configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
        defaults: {
          currency,
          responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' },
        },
      },
      { idempotencyKey: `connect-account-${organizationId}-${replaces ?? 'first'}` },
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

      const notification = this.stripe.parseEventNotification(
        rawBody,
        signature,
        this.accountWebhookSecret ?? this.webhookSecret,
      );
      const { id, type, context } = notification;
      const related = relatedAccountSchema.safeParse(
        'related_object' in notification ? notification.related_object : null,
      );

      // Account events name the account as their context, or as the object they're about.
      return {
        id,
        type,
        accountId: context?.toString() ?? (related.success ? related.data.id : null),
        objectId: null,
      };
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new WebhookSignatureInvalidError();
      }

      throw error;
    }
  }
}
