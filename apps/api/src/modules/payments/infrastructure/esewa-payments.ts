import { randomBytes } from 'node:crypto';

import type { CurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PaymentStillOpenError, RefundRefusedError } from '../domain/payment-errors.js';

import { EsewaApi, type EsewaStatus } from './esewa-api.js';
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

/** Never posted, or its session ran out, or eSewa reversed it: it can never be paid now. */
const OVER: ReadonlySet<EsewaStatus> = new Set(['NOT_FOUND', 'CANCELED']);
/** Money that has moved, whether or not it has since gone back. */
const TAKEN: ReadonlySet<EsewaStatus> = new Set(['COMPLETE', 'FULL_REFUND', 'PARTIAL_REFUND']);
const GIVEN_BACK: ReadonlySet<EsewaStatus> = new Set(['FULL_REFUND', 'PARTIAL_REFUND']);

const NOT_YET =
  'Refunds through eSewa come with rupee payouts. To take the tickets back, cancel the order.';
const STILL_OPEN =
  'Finish paying on eSewa’s page, or try again once that payment has timed out there.';

/**
 * The checkout, the attempt, something new each time, and the total. eSewa finds a payment by its
 * id and total together, and a stored payment keeps only the id, so the id carries the total.
 */
function transactionUuid({ checkoutId, attempt, amountMinor }: PaymentToStart): string {
  return `${checkoutId}-${String(attempt)}-${randomBytes(4).toString('hex')}-${String(amountMinor)}`;
}

function amountOf(reference: string): number {
  return Number(reference.slice(reference.lastIndexOf('-') + 1));
}

/**
 * eSewa as a provider, for rupees (decision 437). Mela collects (427), so the payee has no account.
 * Nothing is sent to eSewa to start a payment: the buyer's browser posts a form signed here, which
 * eSewa takes once, and its status check is the only answer trusted. eSewa has no refund call, so
 * `sendsRefunds` is false and what is owed goes back by hand.
 */
@Injectable()
export class EsewaPayments extends PaymentProvider {
  readonly id = 'ESEWA';
  readonly sendsRefunds = false;

  constructor(private readonly api: EsewaApi) {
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

  /** Mela, wherever eSewa is set up. Organiser checks before Mela collects come with payouts. */
  payee(): Promise<Payee | null> {
    return Promise.resolve(this.isSetUp ? { accountId: null } : null);
  }

  /**
   * A new form each time, since eSewa refuses an id twice. Refused outright while the open one can
   * still be paid: it can't be handed back, and a second could be paid as well.
   */
  async startPayment(
    payment: PaymentToStart,
    _payee: Payee,
    open: OpenPayment | null,
  ): Promise<StartedPayment> {
    if (open && !(await this.cancelPayment(open))) {
      throw new PaymentStillOpenError(STILL_OPEN);
    }

    const reference = transactionUuid(payment);
    const { url, fields } = this.api.form({
      transactionUuid: reference,
      amountMinor: payment.amountMinor,
      successUrl: payment.returnUrl,
      failureUrl: `${payment.returnUrl}?payment=failed`,
    });

    return {
      reference,
      accountId: null,
      url: null,
      confirmation: { provider: 'ESEWA', url, fields },
    };
  }

  async retrievePayment({ reference }: PaymentRef): Promise<PaymentState> {
    const { status, totalAmountMinor } = await this.api.check(reference, amountOf(reference));

    return {
      isPaid: TAKEN.has(status),
      amountMinor: totalAmountMinor,
      // As with Khalti, any refund is treated as all of it, which stops an order being written.
      refundedMinor: GIVEN_BACK.has(status) ? totalAmountMinor : 0,
      checkoutId: null,
    };
  }

  async cancelPayment({ reference }: PaymentRef): Promise<boolean> {
    return OVER.has((await this.api.check(reference, amountOf(reference))).status);
  }

  refundPayment(): Promise<void> {
    return Promise.reject(new Error('eSewa has no refund call, so this is sent back by hand'));
  }

  /** eSewa has no refund call, so every refund is sent from its merchant portal by a person. */
  sendsRefund(): boolean {
    return false;
  }

  createRefund(): Promise<RefundState> {
    return Promise.reject(new RefundRefusedError(NOT_YET));
  }

  retrieveRefund(): Promise<RefundState> {
    return Promise.reject(new Error('eSewa refunds are not made through Mela'));
  }

  feeRefunded(): Promise<number> {
    return Promise.resolve(0);
  }
}
