import { describe, expect, it } from 'vitest';

import { generateCodes } from './promo-batch.js';

describe('generateCodes', () => {
  it('makes as many unique codes as were asked for', () => {
    const codes = generateCodes('STREET', 500);

    expect(new Set(codes).size).toBe(500);
  });

  it('starts each with the prefix, and leaves out characters people misread', () => {
    for (const code of generateCodes('VIP', 200)) {
      expect(code).toMatch(/^VIP-[A-HJKMNP-Z2-9]{8}$/);
    }
  });
});
