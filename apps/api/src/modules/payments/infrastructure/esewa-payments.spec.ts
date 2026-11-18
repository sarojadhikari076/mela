import { describe, expect, it, vi } from 'vitest';

import { PaymentStillOpenError, RefundRefusedError } from '../domain/payment-errors.js';

import type { EsewaStatus, NewEsewaPayment } from './esewa-api.js';
import { EsewaPayments } from './esewa-payments.js';

const CHECKOUT = '0197a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const OPEN = {
  provider: 'ESEWA',
  reference: `${CHECKOUT}-0-lx9k2abc-157500`,
  accountId: null,
  url: null,
} as const;

/** eSewa, where every payment asked about is in `status`. */
function esewaAt(status: EsewaStatus) {
  const api = {
    isConfigured: true,
    isLive: false,
    check: vi.fn().mockResolvedValue({ status, totalAmountMinor: 157_500, refId: null }),
    form: vi.fn(({ transactionUuid }: NewEsewaPayment) => ({
      url: 'https://pay.test/form',
      fields: { transaction_uuid: transactionUuid },
    })),
  };

  return { api, payments: new EsewaPayments(api) };
}

const START = {
  organizationId: 'org-1',
  checkoutId: CHECKOUT,
  amountMinor: 157_500,
  platformFeeMinor: 7_500,
  currency: 'NPR',
  description: 'Dhun Nights',
  attempt: 0,
  returnUrl: `https://melatickets.com/e/dhun/checkout/${CHECKOUT}`,
} as const;

describe('EsewaPayments', () => {
  it('signs a new form for the total, coming back to the checkout either way', async () => {
    const { api, payments } = esewaAt('NOT_FOUND');
    const started = await payments.startPayment(START, { accountId: null }, null);

    expect(started).toMatchObject({
      accountId: null,
      url: null,
      confirmation: { provider: 'ESEWA', url: 'https://pay.test/form' },
    });
    expect(started.reference).toMatch(new RegExp(`^${CHECKOUT}-0-[a-z0-9]+-157500$`));
    expect(api.form).toHaveBeenCalledWith({
      transactionUuid: started.reference,
      amountMinor: 157_500,
      successUrl: START.returnUrl,
      failureUrl: `${START.returnUrl}?payment=failed`,
    });
  });

  it('asks eSewa about a payment with the total its id carries, as eSewa requires', async () => {
    const { api, payments } = esewaAt('PENDING');

    await payments.retrievePayment(OPEN);

    expect(api.check).toHaveBeenCalledWith(OPEN.reference, 157_500);
  });

  it('signs another form once the open one can never be paid', async () => {
    for (const status of ['NOT_FOUND', 'CANCELED'] as const) {
      const { payments } = esewaAt(status);
      const started = await payments.startPayment(START, { accountId: null }, OPEN);

      expect(started.reference).not.toBe(OPEN.reference);
    }
  });

  it('starts nothing while the open one can still be paid, as eSewa takes each form once', async () => {
    for (const status of ['PENDING', 'AMBIGUOUS', 'COMPLETE'] as const) {
      const { api, payments } = esewaAt(status);

      await expect(payments.startPayment(START, { accountId: null }, OPEN)).rejects.toBeInstanceOf(
        PaymentStillOpenError,
      );
      expect(api.form).not.toHaveBeenCalled();
    }
  });

  it('lets a payment go only once eSewa says it can never be paid', async () => {
    for (const status of ['NOT_FOUND', 'CANCELED'] as const) {
      await expect(esewaAt(status).payments.cancelPayment(OPEN)).resolves.toBe(true);
    }

    for (const status of ['PENDING', 'AMBIGUOUS', 'COMPLETE'] as const) {
      await expect(esewaAt(status).payments.cancelPayment(OPEN)).resolves.toBe(false);
    }
  });

  it('counts only money that moved as paid, and any refund as all of it', async () => {
    await expect(esewaAt('COMPLETE').payments.retrievePayment(OPEN)).resolves.toEqual({
      isPaid: true,
      amountMinor: 157_500,
      refundedMinor: 0,
      checkoutId: null,
    });
    await expect(esewaAt('AMBIGUOUS').payments.retrievePayment(OPEN)).resolves.toMatchObject({
      isPaid: false,
    });
    await expect(esewaAt('PARTIAL_REFUND').payments.retrievePayment(OPEN)).resolves.toMatchObject({
      isPaid: true,
      refundedMinor: 157_500,
    });
  });

  it('sends nothing back itself, since eSewa has no refund call', async () => {
    const { payments } = esewaAt('COMPLETE');

    expect(payments.sendsRefunds).toBe(false);
    await expect(payments.refundPayment()).rejects.toThrow(/by hand/);
    await expect(payments.createRefund()).rejects.toBeInstanceOf(RefundRefusedError);
  });
});
