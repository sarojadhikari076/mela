import { describe, expect, it } from 'vitest';

import { refundsThrough } from './provider-refunds.js';

describe('refundsThrough', () => {
  it('refunds through every provider, rupee wallets included (decision 465)', () => {
    expect(refundsThrough('STRIPE')).toBe(true);
    expect(refundsThrough('KHALTI')).toBe(true);
    expect(refundsThrough('ESEWA')).toBe(true);
  });

  it('refunds nothing that no provider took', () => {
    expect(refundsThrough(null)).toBe(false);
  });
});
