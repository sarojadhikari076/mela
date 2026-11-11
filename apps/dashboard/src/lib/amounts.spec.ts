import { describe, expect, it } from 'vitest';

import { formatAmounts } from './amounts';

describe('formatAmounts', () => {
  it('shows one currency as one amount', () => {
    expect(formatAmounts([{ amountMinor: 8260, currency: 'GBP' }])).toBe('£82.60');
  });

  it('shows several currencies side by side, never added', () => {
    expect(
      formatAmounts([
        { amountMinor: 8260, currency: 'GBP' },
        { amountMinor: 9900, currency: 'AUD' },
      ]),
    ).toBe('£82.60 · A$99.00');
  });

  it('shows nothing sold as a zero', () => {
    expect(formatAmounts([])).toBe('£0.00');
  });
});
