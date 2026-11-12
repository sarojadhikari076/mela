import type { CurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { payoutStatus } from '../domain/payout-status.js';
import { stripeRegion } from '../domain/stripe-region.js';

import { PaymentAccountsRepository } from './payment-accounts.repository.js';
import {
  PaymentProvider,
  type Payee,
  type PaymentRef,
  type PaymentState,
  type PaymentToStart,
  type RefundState,
  type RefundToSend,
  type StartedPayment,
} from './payment-provider.js';
import { StripeApi } from './stripe-api.js';

const SUCCEEDED = 'succeeded';

/** A Stripe payment is a direct charge, so it always lives on an organiser's own account. */
function accountOf({ accountId, reference }: PaymentRef): string {
  if (accountId === null) {
    throw new Error(`Stripe payment ${reference} names no account`);
  }

  return accountId;
}

/**
 * Stripe as a provider (decision 434): a direct charge on the organiser's own Stripe account, with
 * Mela's share as an application fee (doc 07), in every currency a Stripe account opens for.
 */
@Injectable()
export class StripePayments extends PaymentProvider {
  readonly id = 'STRIPE';
  readonly sendsRefunds = true;

  constructor(
    private readonly api: StripeApi,
    private readonly accounts: PaymentAccountsRepository,
  ) {
    super();
  }

  /**
   * Always, unlike the wallets, which Mela collects through with its own keys: a Stripe payment
   * lands on the organiser's own account, so whether one can be taken is that account's (`payee`),
   * and a server without Stripe's keys refuses at the payment step, where the buyer is told nobody
   * was charged. Publishing and checkout up to that step behave the same everywhere, which a test
   * run with no Stripe keys, as CI's is, relies on.
   */
  get isSetUp(): boolean {
    return true;
  }

  sellsIn(currency: CurrencyCode): boolean {
    return stripeRegion(currency) !== null;
  }

  /** The organiser's own account, once Stripe has made it able to take payments and pay out. */
  async payee(organizationId: string): Promise<Payee | null> {
    const account = await this.accounts.findByOrganization(organizationId);

    return account && payoutStatus(account) === 'ACTIVE'
      ? { accountId: account.stripeAccountId }
      : null;
  }

  /**
   * Stripe's idempotency key is the checkout and the attempt, so starting again at the same price
   * hands back the same payment, and an open one needs no special care.
   */
  async startPayment(payment: PaymentToStart, payee: Payee): Promise<StartedPayment> {
    // Read first, so a server with no keys refuses before Stripe is asked for anything.
    const { publishableKey } = this.api;
    const accountId = accountOf({ provider: this.id, reference: payment.checkoutId, ...payee });
    const { id, clientSecret } = await this.api.createPayment({ ...payment, accountId });

    return {
      reference: id,
      accountId,
      confirmation: { provider: 'STRIPE', publishableKey, accountId, clientSecret },
      url: null,
    };
  }

  async retrievePayment(payment: PaymentRef): Promise<PaymentState> {
    const { status, amountMinor, refundedMinor, checkoutId } = await this.api.retrievePayment(
      accountOf(payment),
      payment.reference,
    );

    return { isPaid: status === SUCCEEDED, amountMinor, refundedMinor, checkoutId };
  }

  cancelPayment(payment: PaymentRef): Promise<boolean> {
    return this.api.cancelPayment(accountOf(payment), payment.reference);
  }

  refundPayment(payment: PaymentRef): Promise<void> {
    return this.api.refundPayment(accountOf(payment), payment.reference);
  }

  /** Stripe refunds any part, keyed so a repeat can't refund twice. */
  sendsRefund(): boolean {
    return true;
  }

  createRefund(payment: PaymentRef, refund: RefundToSend): Promise<RefundState> {
    return this.api.createRefund({
      refundId: refund.refundId,
      accountId: accountOf(payment),
      paymentIntentId: payment.reference,
      amountMinor: refund.amountMinor,
      refundApplicationFee: refund.includesFee,
      reason: refund.reason,
    });
  }

  retrieveRefund(payment: PaymentRef, providerRefundId: string): Promise<RefundState> {
    return this.api.retrieveRefund(accountOf(payment), providerRefundId);
  }

  feeRefunded(payment: PaymentRef): Promise<number> {
    return this.api.applicationFeeRefunded(accountOf(payment), payment.reference);
  }
}
