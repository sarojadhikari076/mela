import { describe, expect, it } from 'vitest';

import { hasSignedInHint } from './signed-in-hint';

describe('hasSignedInHint', () => {
  it('reads the hint the API sets beside the session (decision 1046)', () => {
    expect(hasSignedInHint('NEXT_LOCALE=ne; mela-shop.signed-in=1')).toBe(true);
  });

  it('is signed out without it, or once it is cleared', () => {
    expect(hasSignedInHint('NEXT_LOCALE=ne')).toBe(false);
    expect(hasSignedInHint('mela-shop.signed-in=')).toBe(false);
    expect(hasSignedInHint('')).toBe(false);
  });
});
