import type { CurrencyCode, PaymentConfirmation, PaymentProviderId } from '@mela/contracts';

import type { PaymentRef } from '../domain/payment-ref.js';

export type { PaymentRef };

export type PaymentToStart = {
  organizationId: string;
  checkoutId: string;
  amountMinor: number;
  /** Mela's share. Stripe takes it as an application fee; a provider Mela collects through keeps it. */
  platformFeeMinor: number;
  currency: CurrencyCode;
  /** What the buyer sees on their statement, as far as the provider allows. */
  description: string;
  /** Goes up whenever the price may have changed, so a provider never hands back an older payment. */
  attempt: number;
};

/**
 * Who a payment would be made out to: the account the money lands in, which is the organiser's own
 * Stripe account, or null where Mela collects (decision 427).
 */
export type Payee = Pick<PaymentRef, 'accountId'>;

export type StartedPayment = Omit<PaymentRef, 'provider'> & {
  /** How the buyer finishes paying, which only the browser needs. */
  confirmation: PaymentConfirmation;
};

export type PaymentState = {
  isPaid: boolean;
  amountMinor: number;
  /** Given back so far, whoever gave it. */
  refundedMinor: number;
  /** The checkout the payment says it is for, so one can't complete another. */
  checkoutId: string | null;
};

export type RefundToSend = {
  /** Ours, which keys the call, so a retry can't refund twice. */
  refundId: string;
  amountMinor: number;
  /** Whether Mela's fee goes back with it, in proportion. */
  includesFee: boolean;
  reason: 'requested_by_customer' | 'duplicate' | 'fraudulent' | null;
};

export type RefundState = {
  id: string;
  status: 'pending' | 'succeeded' | 'failed';
  failureReason: string | null;
};

/**
 * The part of a payment provider that checkout and refunds use (decision 434). Everything here is
 * keyed by a `PaymentRef`, never by an organisation's current account, because an organiser can
 * reconnect while a payment is still out. Opening accounts, onboarding and webhooks are each
 * provider's own business and stay out of it.
 */
export abstract class PaymentProvider {
  abstract readonly id: PaymentProviderId;

  /** Whether it takes payments in this currency at all. */
  abstract sellsIn(currency: CurrencyCode): boolean;

  /**
   * Who this organisation's payments would be made out to now, or null when it can't be paid
   * through this provider. Read from what's stored, never the provider, because publishing and
   * every basket with a price ask.
   */
  abstract payee(organizationId: string): Promise<Payee | null>;

  /**
   * Made out to the payee `payee` gave, read once for both. Throws when the provider refuses or
   * can't be reached, and nothing has been charged then.
   */
  abstract startPayment(payment: PaymentToStart, payee: Payee): Promise<StartedPayment>;

  abstract retrievePayment(payment: PaymentRef): Promise<PaymentState>;

  /** False when the money is already moving, so the payment can't be stopped. */
  abstract cancelPayment(payment: PaymentRef): Promise<boolean>;

  /** All of it back, for a paid checkout that can't become an order. */
  abstract refundPayment(payment: PaymentRef): Promise<void>;

  /** Throws `RefundRefusedError` when the provider says no. Anything else may be worth repeating. */
  abstract createRefund(payment: PaymentRef, refund: RefundToSend): Promise<RefundState>;

  abstract retrieveRefund(payment: PaymentRef, providerRefundId: string): Promise<RefundState>;

  /** All of Mela's fee given back so far, as a total. */
  abstract feeRefunded(payment: PaymentRef): Promise<number>;
}
