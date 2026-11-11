import { ConfigService } from '@nestjs/config';

import { parseEnv } from '#core/config/env.js';
import { EnvService } from '#core/config/env.service.js';

import { RefundRefusedError } from '../../src/modules/payments/domain/payment-errors.js';
import type { StripeAccountState } from '../../src/modules/payments/domain/payout-status.js';
import type {
  NewStripePayment,
  NewStripeRefund,
  StripePaymentState,
  RefundState,
} from '../../src/modules/payments/infrastructure/stripe-api.js';
import { StripeGateway } from '../../src/modules/payments/infrastructure/stripe-gateway.js';

/** Signature checks stay real. Only the calls that would reach Stripe are replaced. */
export class FakeStripe extends StripeGateway {
  state: StripeAccountState = { chargesEnabled: false, payoutsEnabled: false, detailsDue: true };
  payments = new Map<string, NewStripePayment & { status: string; refundedMinor?: number }>();
  refunds: string[] = [];
  refundRequests: NewStripeRefund[] = [];
  /** Refunds Stripe won't describe, as when their account has disconnected. */
  unreadableRefunds = new Set<string>();
  refundStatus: RefundState['status'] = 'succeeded';
  refusal: string | null = null;
  isRefundsDown = false;
  feeRefunded = 0;
  walletDomains: { accountId: string; domain: string }[] = [];
  isWalletDomainRefused = false;
  isWalletDomainActive = true;

  constructor() {
    super(new EnvService(new ConfigService(parseEnv(process.env))));
  }

  override retrieveAccount(): Promise<StripeAccountState> {
    return Promise.resolve(this.state);
  }

  /** The same checkout gets the same payment, as Stripe's idempotency key promises. */
  override createPayment(payment: NewStripePayment) {
    const id =
      payment.attempt === 0
        ? `pi_${payment.checkoutId}`
        : `pi_${payment.checkoutId}_${String(payment.attempt)}`;

    this.payments.set(id, { ...payment, status: 'requires_payment_method' });

    return Promise.resolve({ id, clientSecret: `${id}_secret` });
  }

  override retrievePayment(_accountId: string, id: string): Promise<StripePaymentState> {
    const payment = this.payments.get(id);

    return Promise.resolve({
      id,
      status: payment?.status ?? 'canceled',
      amountMinor: payment?.amountMinor ?? 0,
      refundedMinor: payment?.refundedMinor ?? 0,
      checkoutId: payment?.checkoutId ?? null,
    });
  }

  override refundPayment(_accountId: string, id: string): Promise<void> {
    const payment = this.payments.get(id);

    this.refunds.push(id);

    if (payment) {
      this.payments.set(id, { ...payment, refundedMinor: payment.amountMinor });
    }

    return Promise.resolve();
  }

  override createRefund(refund: NewStripeRefund): Promise<RefundState> {
    this.refundRequests.push(refund);

    if (this.refusal) {
      return Promise.reject(new RefundRefusedError(this.refusal));
    }

    if (this.isRefundsDown) {
      return Promise.reject(new Error('Stripe is unreachable'));
    }

    return Promise.resolve({
      id: `re_${refund.refundId}`,
      status: this.refundStatus,
      failureReason: null,
    });
  }

  override retrieveRefund(_accountId: string, id: string): Promise<RefundState> {
    if (this.unreadableRefunds.has(id)) {
      return Promise.reject(new Error('This account is no longer connected'));
    }

    return Promise.resolve({ id, status: this.refundStatus, failureReason: null });
  }

  override applicationFeeRefunded(): Promise<number> {
    return Promise.resolve(this.feeRefunded);
  }

  override cancelPayment(_accountId: string, id: string): Promise<boolean> {
    const payment = this.payments.get(id);

    // Stripe can't cancel a payment once its money is moving.
    if (payment?.status === 'succeeded' || payment?.status === 'processing') {
      return Promise.resolve(false);
    }

    if (payment) {
      this.payments.set(id, { ...payment, status: 'canceled' });
    }

    return Promise.resolve(true);
  }

  override registerWalletDomain(accountId: string, domain: string): Promise<boolean> {
    if (this.isWalletDomainRefused) {
      return Promise.reject(new Error('Stripe refused the domain'));
    }

    this.walletDomains.push({ accountId, domain });

    return Promise.resolve(this.isWalletDomainActive);
  }

  setStatus(id: string, status: string): void {
    const payment = this.payments.get(id);

    if (payment) {
      this.payments.set(id, { ...payment, status });
    }
  }

  pay(id: string, change: Partial<NewStripePayment> = {}): void {
    const payment = this.payments.get(id);

    if (payment) {
      this.payments.set(id, { ...payment, ...change, status: 'succeeded' });
    }
  }
}
