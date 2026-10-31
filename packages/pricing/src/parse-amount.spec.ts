import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { formatAmount, parseAmount } from './parse-amount.js';

describe('parseAmount', () => {
  it.each([
    ['12.50', 1250],
    ['12.5', 1250],
    ['12', 1200],
    ['0', 0],
    ['0.00', 0],
    ['  7.05 ', 705],
    // 19.99 * 100 is 1998.9999999999998 in floating point.
    ['19.99', 1999],
    ['1.15', 115],
  ])('reads %j as %i minor units', (text, amountMinor) => {
    expect(parseAmount(text)).toBe(amountMinor);
  });

  it.each([[''], ['abc'], ['-5'], ['1.234'], ['1,000'], ['£5'], ['1e3'], ['.5'], ['5.']])(
    'refuses %j',
    (text) => {
      expect(parseAmount(text)).toBeNull();
    },
  );

  it('round-trips every amount exactly', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000_000 }), (amountMinor) => {
        expect(parseAmount(formatAmount(amountMinor))).toBe(amountMinor);
      }),
    );
  });
});
