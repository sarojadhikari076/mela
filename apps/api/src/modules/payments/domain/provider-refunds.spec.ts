import { describe, expect, it } from 'vitest';

import { refundsThrough } from './provider-refunds.js';

describe('refundsThrough', () => {
  it('refunds through Stripe, and not yet through Khalti', () => {
    expect(refundsThrough('STRIPE')).toBe(true);
    expect(refundsThrough('KHALTI')).toBe(false);
  });

  it('refunds nothing that no provider took', () => {
    expect(refundsThrough(null)).toBe(false);
  });
});
