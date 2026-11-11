import {
  KhaltiApi,
  type KhaltiLookup,
  type KhaltiStatus,
  type NewKhaltiPayment,
} from '../../src/modules/payments/infrastructure/khalti-api.js';

type KhaltiPayment = NewKhaltiPayment & {
  status: KhaltiStatus;
  transactionId: string | null;
  paidMinor: number;
};

/** Khalti's sandbox, in memory: every payment link it gave out, and what became of each. */
export class FakeKhalti extends KhaltiApi {
  isConfigured = true;
  payments = new Map<string, KhaltiPayment>();
  /** The transactions given back, in order. */
  refunds: string[] = [];

  initiate(payment: NewKhaltiPayment): Promise<{ pidx: string; paymentUrl: string }> {
    const pidx = `pidx_${String(this.payments.size + 1)}_${payment.purchaseOrderId.slice(0, 8)}`;

    this.payments.set(pidx, {
      ...payment,
      status: 'Initiated',
      transactionId: null,
      paidMinor: payment.amountMinor,
    });

    return Promise.resolve({ pidx, paymentUrl: `https://test-pay.khalti.test/?pidx=${pidx}` });
  }

  lookup(pidx: string): Promise<KhaltiLookup> {
    const payment = this.payments.get(pidx);

    return Promise.resolve({
      status: payment?.status ?? 'Expired',
      totalAmountMinor: payment?.paidMinor ?? 0,
      transactionId: payment?.transactionId ?? null,
    });
  }

  refundAll(transactionId: string): Promise<void> {
    this.refunds.push(transactionId);

    for (const [pidx, payment] of this.payments) {
      if (payment.transactionId === transactionId) {
        this.payments.set(pidx, { ...payment, status: 'Refunded' });
      }
    }

    return Promise.resolve();
  }

  /** The buyer pays on Khalti's page, for `paidMinor` if it differs from what was asked. */
  pay(pidx: string, paidMinor?: number): void {
    const payment = this.payments.get(pidx);

    if (payment) {
      this.payments.set(pidx, {
        ...payment,
        status: 'Completed',
        transactionId: `txn_${pidx}`,
        paidMinor: paidMinor ?? payment.amountMinor,
      });
    }
  }

  setStatus(pidx: string, status: KhaltiStatus): void {
    const payment = this.payments.get(pidx);

    if (payment) {
      this.payments.set(pidx, { ...payment, status });
    }
  }

  /** The one payment link given out for a checkout, or the latest of several. */
  latestFor(checkoutId: string): [string, KhaltiPayment] | undefined {
    return [...this.payments].findLast(([, { purchaseOrderId }]) =>
      purchaseOrderId.startsWith(checkoutId),
    );
  }
}
