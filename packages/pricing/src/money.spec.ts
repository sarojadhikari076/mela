import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addMoney, inCurrency, money } from './money.js';

const safeAmount = fc.integer({ min: -1_000_000_000, max: 1_000_000_000 });

describe('money', () => {
  it('holds an integer amount of minor units with a currency', () => {
    expect(money(2500, 'GBP')).toEqual({ amountMinor: 2500, currency: 'GBP' });
  });

  it.each([[10.5], [Number.NaN], [Number.POSITIVE_INFINITY], [Number.MAX_SAFE_INTEGER + 1]])(
    'rejects %s as an amount',
    (amount) => {
      expect(() => money(amount, 'GBP')).toThrow(RangeError);
    },
  );

  it.each([['gbp'], ['GB'], ['GBPX'], ['']])('rejects %j as a currency', (currency) => {
    expect(() => money(100, currency)).toThrow(RangeError);
  });
});

describe('addMoney', () => {
  it('adds amounts in the same currency', () => {
    expect(addMoney(money(1999, 'GBP'), money(1, 'GBP'))).toEqual(money(2000, 'GBP'));
  });

  it('refuses to mix currencies', () => {
    expect(() => addMoney(money(100, 'GBP'), money(100, 'EUR'))).toThrow(TypeError);
  });

  it('refuses a total too large to be exact', () => {
    expect(() => addMoney(money(Number.MAX_SAFE_INTEGER, 'GBP'), money(1, 'GBP'))).toThrow(
      RangeError,
    );
  });

  it('gives the same total in either order', () => {
    fc.assert(
      fc.property(safeAmount, safeAmount, (a, b) => {
        expect(addMoney(money(a, 'GBP'), money(b, 'GBP'))).toEqual(
          addMoney(money(b, 'GBP'), money(a, 'GBP')),
        );
      }),
    );
  });

  it('keeps the total an integer', () => {
    fc.assert(
      fc.property(safeAmount, safeAmount, (a, b) => {
        const { amountMinor } = addMoney(money(a, 'GBP'), money(b, 'GBP'));
        expect(Number.isSafeInteger(amountMinor)).toBe(true);
      }),
    );
  });
});

describe('inCurrency', () => {
  it('makes every amount in the currency it was given', () => {
    const gbp = inCurrency('GBP');

    expect(gbp(2_065)).toEqual({ amountMinor: 2_065, currency: 'GBP' });
    expect(gbp(0)).toEqual({ amountMinor: 0, currency: 'GBP' });
  });

  it("takes a SQL sum's bigint", () => {
    expect(inCurrency('GBP')(4_130n)).toEqual({ amountMinor: 4_130, currency: 'GBP' });
  });

  it('refuses a total too large to be a number, rather than reporting a wrong one', () => {
    expect(() => inCurrency('GBP')(2n ** 60n)).toThrow(RangeError);
  });
});
