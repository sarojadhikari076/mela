import { describe, expect, it } from 'vitest';

import { countFromTyped, formatLakh, lakhOfMinor, minorFromLakh } from './lakh.js';

const rupees = (amount: number) => amount * 100;

describe('a family’s sums in lakh and crore (doc 24)', () => {
  it('says a budget the way families do', () => {
    expect(formatLakh(rupees(800_000), 'en')).toBe('Rs 8 lakh');
    expect(formatLakh(rupees(1_250_000), 'en')).toBe('Rs 12.5 lakh');
    expect(formatLakh(rupees(12_000_000), 'en')).toBe('Rs 1.2 crore');
  });

  it('in Nepali digits and words', () => {
    expect(formatLakh(rupees(800_000), 'ne')).toBe('रु ८ लाख');
    expect(formatLakh(rupees(35_000_000), 'ne')).toBe('रु ३.५ करोड');
  });

  it('writes a sum under a lakh in full, grouped the South Asian way', () => {
    expect(formatLakh(rupees(50_000), 'en')).toBe('Rs 50,000');
    expect(formatLakh(rupees(99_999), 'ne')).toBe('रु ९९,९९९');
  });
});

describe('sums and counts as a family types them (doc 24)', () => {
  it('reads lakh in either script, and an empty box as none', () => {
    expect(minorFromLakh('8.5', 10_000)).toBe(rupees(850_000));
    expect(minorFromLakh(' ८.५ ', 10_000)).toBe(rupees(850_000));
    expect(minorFromLakh('', 10_000)).toBeNull();
    expect(lakhOfMinor(rupees(850_000))).toBe('8.5');
  });

  it('refuses what isn’t a sum, or is past the most', () => {
    expect(minorFromLakh('eight', 10_000)).toBeNaN();
    expect(minorFromLakh('-1', 10_000)).toBeNaN();
    expect(minorFromLakh('10001', 10_000)).toBeNaN();
  });

  it('reads a count in either script, whole and at least one', () => {
    expect(countFromTyped('२५०', 5_000)).toBe(250);
    expect(countFromTyped('', 5_000)).toBeNull();
    expect(countFromTyped('2.5', 5_000)).toBeNaN();
    expect(countFromTyped('0', 5_000)).toBeNaN();
  });
});
