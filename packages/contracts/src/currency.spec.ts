import { describe, expect, it } from 'vitest';

import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, toCurrencyCode } from './currency.js';

describe('toCurrencyCode', () => {
  it('returns every supported code as itself', () => {
    for (const code of SUPPORTED_CURRENCIES) {
      expect(toCurrencyCode(code)).toBe(code);
    }
  });

  it('refuses a code the platform does not sell in, rather than showing it as another', () => {
    expect(() => toCurrencyCode('XXX')).toThrow('Unsupported currency "XXX"');
    expect(() => toCurrencyCode(DEFAULT_CURRENCY.toLowerCase())).toThrow(RangeError);
  });
});
