import { describe, expect, it } from 'vitest';

import { prefixQuery } from './search-terms.js';

describe('prefixQuery', () => {
  it('needs every word, and lets each be half-typed', () => {
    expect(prefixQuery('Dhun  Nig')).toBe('dhun:* & nig:*');
  });

  it('keeps Devanagari words whole, vowel signs and all', () => {
    expect(prefixQuery('धुन काठमाडौं')).toBe('धुन:* & काठमाडौं:*');
  });

  it("drops anything tsquery would read as syntax, so a buyer can't write one", () => {
    expect(prefixQuery("rock' | !jazz & (folk):*")).toBe('rock:* & jazz:* & folk:*');
  });

  it('has nothing to look for in punctuation alone', () => {
    expect(prefixQuery(' -- !! ')).toBeNull();
  });

  it('stops at eight words', () => {
    expect(prefixQuery('a b c d e f g h i j')?.split(' & ')).toHaveLength(8);
  });
});
