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
  /** The checkout's own page, where a provider that hosts the payment sends the buyer back. */
  returnUrl: string;
};

/** The payment a checkout already has at this price, with where the buyer finishes it, if hosted. */
export type OpenPayment = PaymentRef & { url: string | null };

/**
 * Who a payment would be made out to: the account the money lands in, which is the organiser's own
 * Stripe account, or null where Mela collects (decision 427).
 */
export type Payee = Pick<PaymentRef, 'accountId'>;

export type StartedPayment = Omit<PaymentRef, 'provider'> & {
  /** How the buyer finishes paying, which only the browser needs. */
  confirmation: PaymentConfirmation;
  /** Where the buyer pays on the provider's own page, kept so Pay can go back there. */
  url: string | null;
};

export type PaymentState = {
  isPaid: boolean;
  amountMinor: number;
  /** Given back so far, whoever gave it. */
  refundedMinor: number;
  /**
   * The checkout the payment says it is for, so one can't complete another. Null where the
   * provider doesn't record it, as Khalti's lookup doesn't: the payment was found by its own
   * reference then, which only one checkout holds.
   */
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
/** A refund about to be made, against the order it comes from. */
export type RefundAsked = { amountMinor: number; totalMinor: number; refundedMinor: number };

export abstract class PaymentProvider {
  abstract readonly id: PaymentProviderId;

  /**
   * Whether money can go back through the provider at all. eSewa has no refund call, so what is
   * owed through it is sent back by hand, from eSewa's merchant portal (decision 437).
   */
  abstract readonly sendsRefunds: boolean;

  /** Whether this server has the provider's keys. Read from the environment alone, so it is free. */
  abstract get isSetUp(): boolean;

  /** Whether it takes real money here, which every public claim waits for (decision 780). */
  get isLive(): boolean {
    return this.isSetUp;
  }

  /** Whether it takes payments in this currency at all. */
  abstract sellsIn(currency: CurrencyCode): boolean;

  /**
   * Who this organisation's payments would be made out to now, or null when it can't be paid
   * through this provider. Read from what's stored, never the provider, because publishing and
   * every basket with a price ask.
   */
  abstract payee(organizationId: string): Promise<Payee | null>;

  /**
   * Made out to the payee `payee` gave, read once for both. `open` is the payment the checkout
   * already has at this price: a provider that can't cancel one hands it back while it can still be
   * paid, or throws `PaymentStillOpenError` if it can't do that either, so a checkout never has two
   * open. Throws when the provider refuses or can't be reached, and nothing has been charged then.
   */
  abstract startPayment(
    payment: PaymentToStart,
    payee: Payee,
    open: OpenPayment | null,
  ): Promise<StartedPayment>;

  abstract retrievePayment(payment: PaymentRef): Promise<PaymentState>;

  /** False when the money is already moving, so the payment can't be stopped. */
  abstract cancelPayment(payment: PaymentRef): Promise<boolean>;

  /** All of it back, for a paid checkout that can't become an order. Asked only if `sendsRefunds`. */
  abstract refundPayment(payment: PaymentRef): Promise<void>;

  /**
   * Whether this provider's own call can send this refund, or a person must (decision 465). Asked
   * when the refund is made, from what's stored: the order's total and what has gone back so far.
   */
  abstract sendsRefund(refund: RefundAsked): boolean;

  /** Throws `RefundRefusedError` when the provider says no. Anything else may be worth repeating. */
  abstract createRefund(payment: PaymentRef, refund: RefundToSend): Promise<RefundState>;

  abstract retrieveRefund(payment: PaymentRef, providerRefundId: string): Promise<RefundState>;

  /** All of Mela's fee given back so far, as a total. */
  abstract feeRefunded(payment: PaymentRef): Promise<number>;
}
