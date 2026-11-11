import { describe, expect, it } from 'vitest';

import { placeOf, storedPayment, toStoredPayment } from './payment-ref.js';

const STRIPE = { provider: 'STRIPE', reference: 'pi_1', accountId: 'acct_1' } as const;

describe('storedPayment', () => {
  it('reads back what was written', () => {
    expect(storedPayment(toStoredPayment(STRIPE))).toEqual(STRIPE);
  });

  it('is nothing for a row with no payment, such as a free order', () => {
    expect(storedPayment(toStoredPayment(null))).toBeNull();
  });

  it('keeps a missing account, which is how a payment Mela collects is written', () => {
    expect(storedPayment(toStoredPayment({ ...STRIPE, accountId: null }))?.accountId).toBeNull();
  });

  it('tells two accounts apart, and an account from Mela collecting', () => {
    expect(placeOf(STRIPE)).toBe(placeOf({ ...STRIPE, reference: 'pi_2' }));
    expect(placeOf(STRIPE)).not.toBe(placeOf({ ...STRIPE, accountId: 'acct_2' }));
    expect(placeOf(STRIPE)).not.toBe(placeOf({ ...STRIPE, accountId: null }));
  });

  it('refuses a provider the code does not know, rather than guessing', () => {
    expect(() =>
      storedPayment({
        paymentProvider: 'PAYPAL',
        paymentReference: 'x',
        paymentAccountId: null,
      }),
    ).toThrow(RangeError);
  });
});
