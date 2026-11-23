import { describe, expect, it } from '@jest/globals';

import { phoneText } from './phone-text';

describe('a number as people read it (decision 1015)', () => {
  it('groups a Nepali mobile and a UK one, and leaves any other as stored', () => {
    expect(phoneText('+9779851000077')).toBe('+977 985-1000077');
    expect(phoneText('+447700900123')).toBe('+44 7700 900123');
    expect(phoneText('+14155550100')).toBe('+14155550100');
  });
});
