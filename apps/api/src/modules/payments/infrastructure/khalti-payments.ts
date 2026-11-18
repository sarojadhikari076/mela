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
  type RefundAsked,
  type RefundState,
  type StartedPayment,
} from './payment-provider.js';

/** The link can never be paid now, so it can be let go and another started. */
const OVER: ReadonlySet<KhaltiStatus> = new Set(['Expired', 'User canceled']);
/** Money that has moved, whether or not it has since gone back. */
const TAKEN: ReadonlySet<KhaltiStatus> = new Set(['Completed', 'Refunded', 'Partially Refunded']);
const GIVEN_BACK: ReadonlySet<KhaltiStatus> = new Set(['Refunded', 'Partially Refunded']);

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

  override get isLive(): boolean {
    return this.api.isLive;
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

  /**
   * Only the whole of a payment nothing has gone back from (decision 465). Khalti's refund call
   * takes no key, so a repeat can't be told from a second refund, and its lookup says only that
   * some went back, never how much. A whole refund is safe on both counts: Khalti refunds a
   * transaction once, and its lookup then says `Refunded`. Anything less is sent by hand.
   */
  sendsRefund({ amountMinor, totalMinor, refundedMinor }: RefundAsked): boolean {
    return refundedMinor === 0 && amountMinor === totalMinor;
  }

  /**
   * Asks Khalti first, so a refund that went before a crash isn't sent twice. The transaction is
   * the refund's id: Khalti refunds each once, so there is only ever one.
   */
  async createRefund({ reference }: PaymentRef): Promise<RefundState> {
    const { status, transactionId } = await this.api.lookup(reference);

    if (transactionId === null) {
      throw new RefundRefusedError('Khalti has no completed payment to refund.');
    }

    if (status === 'Completed') {
      await this.api.refundAll(transactionId);
    } else if (!GIVEN_BACK.has(status)) {
      throw new RefundRefusedError(
        `Khalti says this payment is ${status}, so it can't be refunded.`,
      );
    }

    return { id: transactionId, status: 'succeeded', failureReason: null };
  }

  async retrieveRefund({ reference }: PaymentRef, id: string): Promise<RefundState> {
    const { status } = await this.api.lookup(reference);

    return { id, status: GIVEN_BACK.has(status) ? 'succeeded' : 'pending', failureReason: null };
  }

  feeRefunded(): Promise<number> {
    return Promise.resolve(0);
  }

  private started(reference: string, url: string): StartedPayment {
    return { reference, accountId: null, url, confirmation: { provider: 'KHALTI', url } };
  }
}
