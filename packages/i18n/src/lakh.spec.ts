import { describe, expect, it } from 'vitest';

import { formatLakh } from './lakh.js';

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
