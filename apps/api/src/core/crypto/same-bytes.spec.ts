import { describe, expect, it } from 'vitest';

import { sameBytes } from './same-bytes.js';

const bytes = (text: string) => Buffer.from(text, 'utf8');

describe('sameBytes (decision 1067)', () => {
  it('is true only for the same bytes', () => {
    expect(sameBytes(bytes('mela'), bytes('mela'))).toBe(true);
    expect(sameBytes(bytes('mela'), bytes('melb'))).toBe(false);
  });

  it('is false, not an error, for a different length', () => {
    expect(sameBytes(bytes('mela'), bytes('mela!'))).toBe(false);
    expect(sameBytes(bytes(''), bytes('x'))).toBe(false);
  });
});
