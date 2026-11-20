import { describe, expect, it } from 'vitest';

import { initials } from './names.js';

describe('initials', () => {
  it('takes the first letter of the first two words', () => {
    expect(initials('sita kumari sharma')).toBe('SK');
  });

  it('takes one letter from a single name, and ignores spaces around it', () => {
    expect(initials('  Admin  ')).toBe('A');
  });

  it('works in Devanagari', () => {
    expect(initials('सीता शर्मा')).toBe('सश');
  });

  it('is empty for an empty name', () => {
    expect(initials('')).toBe('');
  });
});
