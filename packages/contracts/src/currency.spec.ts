import { describe, expect, it } from 'vitest';

import {
  DEFAULT_CURRENCY,
  reportCurrency,
  SUPPORTED_CURRENCIES,
  toCurrencyCode,
} from './currency.js';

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

describe('reportCurrency', () => {
  it('answers in the currency asked for, even one with no sales', () => {
    expect(reportCurrency('AUD', ['GBP'])).toBe('AUD');
  });

  it('otherwise answers in the currency with the most orders', () => {
    expect(reportCurrency(undefined, ['AUD', 'GBP'])).toBe('AUD');
  });

  it('falls back to the default before anything is sold', () => {
    expect(reportCurrency(undefined, [])).toBe(DEFAULT_CURRENCY);
  });
});
