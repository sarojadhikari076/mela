import { describe, expect, it } from 'vitest';

import {
  DEFAULT_CURRENCY,
  LARGEST_PRICE_MINOR,
  priceLimits,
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

  it('falls back to an organisation’s own currency when it names one', () => {
    expect(reportCurrency(undefined, [], 'NPR')).toBe('NPR');
    expect(reportCurrency(undefined, ['GBP'], 'NPR')).toBe('GBP');
  });
});

describe('priceLimits', () => {
  it('lets a rupee price go past the pound limit, which in paisa would be NPR 10,000', () => {
    expect(priceLimits('NPR').maxMinor).toBeGreaterThan(priceLimits('GBP').maxMinor);
    expect(priceLimits('NPR').maxMinor).toBeGreaterThanOrEqual(1_500_000);
  });

  it('has a limit for every currency, and the largest one is the field-level ceiling', () => {
    for (const code of SUPPORTED_CURRENCIES) {
      const { minPaidMinor, maxMinor } = priceLimits(code);

      expect(minPaidMinor).toBeGreaterThan(0);
      expect(maxMinor).toBeLessThanOrEqual(LARGEST_PRICE_MINOR);
    }
  });
});
