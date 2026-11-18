import { describe, expect, it, vi } from 'vitest';

import { RefundRefusedError } from '../domain/payment-errors.js';

import type { KhaltiStatus } from './khalti-api.js';
import { KhaltiPayments } from './khalti-payments.js';

const PAYMENT = { provider: 'KHALTI', reference: 'p1', accountId: null } as const;

/** Khalti, where the link `p1` is in `status`. */
function khaltiAt(status: KhaltiStatus) {
  const api = {
    isConfigured: true,
    isLive: false,
    lookup: vi.fn().mockResolvedValue({ status, totalAmountMinor: 157_500, transactionId: 't1' }),
    initiate: vi.fn().mockResolvedValue({ pidx: 'p2', paymentUrl: 'https://pay.test/?pidx=p2' }),
    refundAll: vi.fn().mockResolvedValue(undefined),
  };

  return { api, payments: new KhaltiPayments(api) };
}

const START = {
  organizationId: 'org-1',
  checkoutId: 'c1',
  amountMinor: 157_500,
  platformFeeMinor: 7_500,
  currency: 'NPR',
  description: 'Dhun Nights',
  attempt: 0,
  returnUrl: 'https://melatickets.com/e/dhun/checkout/c1',
} as const;

describe('KhaltiPayments', () => {
  it('lets a link go only once Khalti says it can never be paid', async () => {
    for (const status of ['Expired', 'User canceled'] as const) {
      await expect(khaltiAt(status).payments.cancelPayment(PAYMENT)).resolves.toBe(true);
    }

    for (const status of ['Initiated', 'Pending', 'Completed'] as const) {
      await expect(khaltiAt(status).payments.cancelPayment(PAYMENT)).resolves.toBe(false);
    }
  });

  it('goes back to an open link instead of starting a second', async () => {
    const { api, payments } = khaltiAt('Initiated');
    const open = { ...PAYMENT, url: 'https://pay.test/?pidx=p1' };

    await expect(payments.startPayment(START, { accountId: null }, open)).resolves.toMatchObject({
      reference: 'p1',
      confirmation: { provider: 'KHALTI', url: 'https://pay.test/?pidx=p1' },
    });
    expect(api.initiate).not.toHaveBeenCalled();
  });

  it('starts a new link once the open one is over', async () => {
    const { api, payments } = khaltiAt('Expired');
    const open = { ...PAYMENT, url: 'https://pay.test/?pidx=p1' };

    await expect(payments.startPayment(START, { accountId: null }, open)).resolves.toMatchObject({
      reference: 'p2',
      url: 'https://pay.test/?pidx=p2',
    });
    expect(api.initiate).toHaveBeenCalledWith(
      expect.objectContaining({ returnUrl: START.returnUrl, amountMinor: 157_500 }),
    );
  });

  it('counts only money that moved as paid, and any refund as all of it', async () => {
    await expect(khaltiAt('Completed').payments.retrievePayment(PAYMENT)).resolves.toEqual({
      isPaid: true,
      amountMinor: 157_500,
      refundedMinor: 0,
      checkoutId: null,
    });
    await expect(khaltiAt('Pending').payments.retrievePayment(PAYMENT)).resolves.toMatchObject({
      isPaid: false,
    });
    await expect(
      khaltiAt('Partially Refunded').payments.retrievePayment(PAYMENT),
    ).resolves.toMatchObject({ isPaid: true, refundedMinor: 157_500 });
  });

  it('gives a completed payment back whole, and touches nothing else', async () => {
    const completed = khaltiAt('Completed');
    const refunded = khaltiAt('Refunded');

    await completed.payments.refundPayment(PAYMENT);
    await refunded.payments.refundPayment(PAYMENT);

    expect(completed.api.refundAll).toHaveBeenCalledWith('t1');
    expect(refunded.api.refundAll).not.toHaveBeenCalled();
  });

  it('sends back only the whole of a payment nothing has gone back from (decision 465)', () => {
    const { payments } = khaltiAt('Completed');

    expect(
      payments.sendsRefund({ amountMinor: 157_500, totalMinor: 157_500, refundedMinor: 0 }),
    ).toBe(true);
    expect(
      payments.sendsRefund({ amountMinor: 50_000, totalMinor: 157_500, refundedMinor: 0 }),
    ).toBe(false);
    expect(
      payments.sendsRefund({ amountMinor: 107_500, totalMinor: 157_500, refundedMinor: 50_000 }),
    ).toBe(false);
  });

  it("refunds a completed payment, named by Khalti's transaction", async () => {
    const { api, payments } = khaltiAt('Completed');
    await expect(payments.createRefund(PAYMENT)).resolves.toEqual({
      id: 't1',
      status: 'succeeded',
      failureReason: null,
    });
    expect(api.refundAll).toHaveBeenCalledWith('t1');
  });

  it("doesn't refund again a payment Khalti says has already gone back", async () => {
    const { api, payments } = khaltiAt('Refunded');
    await expect(payments.createRefund(PAYMENT)).resolves.toMatchObject({
      status: 'succeeded',
    });
    expect(api.refundAll).not.toHaveBeenCalled();
  });

  it('refuses to refund a payment that never completed', async () => {
    await expect(khaltiAt('Expired').payments.createRefund(PAYMENT)).rejects.toBeInstanceOf(
      RefundRefusedError,
    );
  });

  it("reads a refund's state from Khalti's lookup", async () => {
    await expect(khaltiAt('Refunded').payments.retrieveRefund(PAYMENT, 't1')).resolves.toEqual({
      id: 't1',
      status: 'succeeded',
      failureReason: null,
    });
    await expect(
      khaltiAt('Completed').payments.retrieveRefund(PAYMENT, 't1'),
    ).resolves.toMatchObject({ status: 'pending' });
  });
});
