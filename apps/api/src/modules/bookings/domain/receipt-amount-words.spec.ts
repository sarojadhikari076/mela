import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { amountInWords } from './receipt-amount-words.js';

/**
 * Decision 723: a receipt says its amount in words, as Nepal's receipts and cheques do, counted in
 * lakh and crore, in the family's language.
 */
const rupees = (amount: number) => amount * 100;

describe('amountInWords', () => {
  it('counts in lakh and crore, in English', () => {
    expect(amountInWords(rupees(125_350) + 50, 'en')).toBe(
      'One lakh twenty-five thousand three hundred and fifty rupees and fifty paisa only',
    );
    expect(amountInWords(rupees(10_200_000), 'en')).toBe('One crore two lakh rupees only');
    expect(amountInWords(rupees(1), 'en')).toBe('One rupee only');
    expect(amountInWords(rupees(100), 'en')).toBe('One hundred rupees only');
    expect(amountInWords(rupees(1_500_000_000), 'en')).toBe(
      'One hundred and fifty crore rupees only',
    );
    expect(amountInWords(1, 'en')).toBe('Zero rupees and one paisa only');
    expect(amountInWords(0, 'en')).toBe('Zero rupees only');
  });

  it('counts in लाख and करोड, in Nepali', () => {
    expect(amountInWords(rupees(125_350) + 50, 'ne')).toBe(
      'एक लाख पच्चीस हजार तीन सय पचास रुपैयाँ पचास पैसा मात्र',
    );
    expect(amountInWords(rupees(10_200_000), 'ne')).toBe('एक करोड दुई लाख रुपैयाँ मात्र');
    expect(amountInWords(rupees(105), 'ne')).toBe('एक सय पाँच रुपैयाँ मात्र');
    expect(amountInWords(rupees(99_999), 'ne')).toBe('उनान्सय हजार नौ सय उनान्सय रुपैयाँ मात्र');
    expect(amountInWords(rupees(1_500_000_000), 'ne')).toBe('एक सय पचास करोड रुपैयाँ मात्र');
    expect(amountInWords(0, 'ne')).toBe('शून्य रुपैयाँ मात्र');
  });

  it('has words for every number a hall could be paid', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: rupees(99_99_99_999) }), (amount) => {
        for (const language of ['en', 'ne'] as const) {
          const words = amountInWords(amount, language);

          expect(words).not.toMatch(/undefined|\s{2}|^\s|\s$/);
        }
      }),
    );
  });

  it('refuses what isn’t a whole number of paisa', () => {
    expect(() => amountInWords(-1, 'en')).toThrow(RangeError);
    expect(() => amountInWords(1.5, 'ne')).toThrow(RangeError);
  });
});
