import {
  EsewaApi,
  type EsewaForm,
  type EsewaPaymentCheck,
  type EsewaStatus,
  type NewEsewaPayment,
} from '../../src/modules/payments/infrastructure/esewa-api.js';

export const FAKE_ESEWA_FORM_URL = 'https://rc-epay.esewa.test/api/epay/main/v2/form';

type EsewaPayment = NewEsewaPayment & { status: EsewaStatus; paidMinor: number };

/** eSewa's test server, in memory: every form signed, and what became of each once posted. */
export class FakeEsewa extends EsewaApi {
  isConfigured = true;
  /** Every form handed out, by its transaction id, in order. */
  payments = new Map<string, EsewaPayment>();

  form(payment: NewEsewaPayment): EsewaForm {
    this.payments.set(payment.transactionUuid, {
      ...payment,
      status: 'NOT_FOUND',
      paidMinor: payment.amountMinor,
    });

    return {
      url: FAKE_ESEWA_FORM_URL,
      fields: {
        total_amount: String(payment.amountMinor / 100),
        transaction_uuid: payment.transactionUuid,
        success_url: payment.successUrl,
        failure_url: payment.failureUrl,
      },
    };
  }

  /** As eSewa does, a total other than the one signed finds nothing. */
  check(transactionUuid: string, amountMinor: number): Promise<EsewaPaymentCheck> {
    const payment = this.payments.get(transactionUuid);
    const found = payment?.amountMinor === amountMinor ? payment : undefined;

    return Promise.resolve({
      status: found?.status ?? 'NOT_FOUND',
      totalAmountMinor: found?.paidMinor ?? amountMinor,
      refId: found?.status === 'COMPLETE' ? `ref_${transactionUuid.slice(-6)}` : null,
    });
  }

  /** The buyer posts the form and lands on eSewa's page, without paying yet. */
  post(transactionUuid: string): void {
    this.setStatus(transactionUuid, 'PENDING');
  }

  /** The buyer pays on eSewa's page, for `paidMinor` if it somehow differs from what was signed. */
  pay(transactionUuid: string, paidMinor?: number): void {
    const payment = this.payments.get(transactionUuid);

    if (payment) {
      this.payments.set(transactionUuid, {
        ...payment,
        status: 'COMPLETE',
        paidMinor: paidMinor ?? payment.amountMinor,
      });
    }
  }

  setStatus(transactionUuid: string, status: EsewaStatus): void {
    const payment = this.payments.get(transactionUuid);

    if (payment) {
      this.payments.set(transactionUuid, { ...payment, status });
    }
  }

  /** The latest form handed out for a checkout. */
  latestFor(checkoutId: string): [string, EsewaPayment] | undefined {
    return [...this.payments].findLast(([transactionUuid]) =>
      transactionUuid.startsWith(checkoutId),
    );
  }
}
