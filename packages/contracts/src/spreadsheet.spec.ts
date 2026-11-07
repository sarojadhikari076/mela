import { describe, expect, it } from 'vitest';

import { minorToDecimal, startsLikeFormula } from './spreadsheet.js';

describe('a cell that would run as a formula', () => {
  it.each(['=1+1', '+44 117 496 0000', '-5', '@SUM(A1)', '\tLeading tab', '\rLeading return'])(
    'spots %j',
    (text) => {
      expect(startsLikeFormula(text)).toBe(true);
    },
  );

  it.each(['Riverside Festival', "O'Brien", '41.30', 'a+b', '', 'Ada Byron'])(
    'leaves %j alone',
    (text) => {
      expect(startsLikeFormula(text)).toBe(false);
    },
  );
});

describe('minor units as a decimal', () => {
  it.each([
    [0, '0.00'],
    [1, '0.01'],
    [9, '0.09'],
    [10, '0.10'],
    [100, '1.00'],
    [4130, '41.30'],
    [999, '9.99'],
    [1_000_000, '10000.00'],
  ])('writes %i as %s', (minor, expected) => {
    expect(minorToDecimal(minor)).toBe(expected);
  });

  it('takes a bigint, because a figure totalled in SQL arrives as one', () => {
    expect(minorToDecimal(4130n)).toBe('41.30');
    expect(minorToDecimal(0n)).toBe('0.00');
  });

  /**
   * A refund can exceed what an event took, on the Finance download, so a negative total is a
   * real figure and not an error. The minus belongs in front of the pounds, not inside them.
   */
  it('keeps a negative amount readable', () => {
    expect(minorToDecimal(-1)).toBe('-0.01');
    expect(minorToDecimal(-4130)).toBe('-41.30');
    expect(minorToDecimal(-100n)).toBe('-1.00');
  });

  /**
   * The reason this does not divide by 100 as a float. `0.07 * 100` is 7.000000000000001, and
   * every float expression near a decimal has a case like it; this one has none, because it
   * never leaves the integers.
   */
  it('is exact where a float is not', () => {
    expect(minorToDecimal(7)).toBe('0.07');
    expect(minorToDecimal(29)).toBe('0.29');
    expect(minorToDecimal(815)).toBe('8.15');
    expect(minorToDecimal(1_005)).toBe('10.05');
  });

  it('holds a figure larger than a float can count in pence', () => {
    // £1bn in pence is well inside a safe integer; this is the bigint path past it.
    expect(minorToDecimal(9_007_199_254_740_993n)).toBe('90071992547409.93');
  });

  /** A fraction of a penny is a bug upstream, and a silent round would hide it. */
  it('refuses something that is not a whole number of minor units', () => {
    expect(() => minorToDecimal(19.99)).toThrow(RangeError);
    expect(() => minorToDecimal(Number.NaN)).toThrow(RangeError);
    expect(() => minorToDecimal(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
