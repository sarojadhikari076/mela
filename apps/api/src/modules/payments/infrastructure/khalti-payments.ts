import type { CurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { RefundRefusedError } from '../domain/payment-errors.js';

import { KhaltiApi, type KhaltiStatus } from './khalti-api.js';
import {
  PaymentProvider,
  type OpenPayment,
  type Payee,
  type PaymentRef,
  type PaymentState,
  type PaymentToStart,
  type RefundState,
  type StartedPayment,
} from './payment-provider.js';

/** The link can never be paid now, so it can be let go and another started. */
const OVER: ReadonlySet<KhaltiStatus> = new Set(['Expired', 'User canceled']);
/** Money that has moved, whether or not it has since gone back. */
const TAKEN: ReadonlySet<KhaltiStatus> = new Set(['Completed', 'Refunded', 'Partially Refunded']);
const GIVEN_BACK: ReadonlySet<KhaltiStatus> = new Set(['Refunded', 'Partially Refunded']);

const NOT_YET =
  'Refunds through Khalti come with rupee payouts. To take the tickets back, cancel the order.';

/**
 * Khalti as a provider, for rupees (decision 436). Mela collects (427), so the payee has no account,
 * and the buyer pays on Khalti's own page. A lookup is the only answer trusted, as Khalti requires,
 * and nothing can cancel a payment link: it is let go only once Khalti says it is over.
 */
@Injectable()
export class KhaltiPayments extends PaymentProvider {
  readonly id = 'KHALTI';
  readonly sendsRefunds = true;

  constructor(private readonly api: KhaltiApi) {
    super();
  }

  get isSetUp(): boolean {
    return this.api.isConfigured;
  }

  sellsIn(currency: CurrencyCode): boolean {
    return currency === 'NPR';
  }

  /** Mela, wherever Khalti is set up. Organiser checks before Mela collects come with payouts. */
  payee(): Promise<Payee | null> {
    return Promise.resolve(this.isSetUp ? { accountId: null } : null);
  }

  /** The open link again while Khalti can still take it, so a checkout never has two. */
  async startPayment(
    payment: PaymentToStart,
    _payee: Payee,
    open: OpenPayment | null,
  ): Promise<StartedPayment> {
    if (open?.url && !OVER.has((await this.api.lookup(open.reference)).status)) {
      return this.started(open.reference, open.url);
    }

    const { pidx, paymentUrl } = await this.api.initiate({
      returnUrl: payment.returnUrl,
      amountMinor: payment.amountMinor,
      // Khalti wants one per link, and a checkout can need a second once the first is over.
      purchaseOrderId: `${payment.checkoutId}-${String(payment.attempt)}-${Date.now().toString(36)}`,
      purchaseOrderName: payment.description,
    });

    return this.started(pidx, paymentUrl);
  }

  async retrievePayment({ reference }: PaymentRef): Promise<PaymentState> {
    const { status, totalAmountMinor } = await this.api.lookup(reference);

    return {
      isPaid: TAKEN.has(status),
      amountMinor: totalAmountMinor,
      // Khalti says only that some went back. Mela never refunds part of a Khalti payment yet, so
      // any is treated as all of it, which stops an order being written for it.
      refundedMinor: GIVEN_BACK.has(status) ? totalAmountMinor : 0,
      checkoutId: null,
    };
  }

  async cancelPayment({ reference }: PaymentRef): Promise<boolean> {
    return OVER.has((await this.api.lookup(reference)).status);
  }

  async refundPayment({ reference }: PaymentRef): Promise<void> {
    const { status, transactionId } = await this.api.lookup(reference);

    if (status === 'Completed' && transactionId !== null) {
      await this.api.refundAll(transactionId);
    }
  }

  createRefund(): Promise<RefundState> {
    return Promise.reject(new RefundRefusedError(NOT_YET));
  }

  retrieveRefund(): Promise<RefundState> {
    return Promise.reject(new Error('Khalti refunds are not made through Mela yet'));
  }

  feeRefunded(): Promise<number> {
    return Promise.resolve(0);
  }

  private started(reference: string, url: string): StartedPayment {
    return { reference, accountId: null, url, confirmation: { provider: 'KHALTI', url } };
  }
}
