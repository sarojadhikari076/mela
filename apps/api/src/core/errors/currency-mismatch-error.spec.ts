import { describe, expect, it } from 'vitest';

import { assertEventCurrency, CurrencyMismatchError } from './currency-mismatch-error.js';

describe('assertEventCurrency', () => {
  const event = { currency: 'GBP' };

  it('accepts amounts in the event’s own currency, or none at all', () => {
    expect(() => {
      assertEventCurrency(event, ['GBP', 'GBP']);
    }).not.toThrow();
    expect(() => {
      assertEventCurrency(event, []);
    }).not.toThrow();
  });

  it('refuses the first amount in another currency, and says which', () => {
    expect(() => {
      assertEventCurrency(event, ['GBP', 'AUD']);
    }).toThrow(CurrencyMismatchError);
    expect(() => {
      assertEventCurrency(event, ['AUD']);
    }).toThrow('Its prices are in GBP, not AUD.');
  });
});
