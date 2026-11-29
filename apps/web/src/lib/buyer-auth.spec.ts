import { describe, expect, it } from 'vitest';

import { hasSignedInHint, returnPath } from './buyer-auth';

describe('returnPath', () => {
  it("goes back to one of the storefront's own pages", () => {
    expect(returnPath('/e/riverside-festival-2027')).toBe('/e/riverside-festival-2027');
    expect(returnPath('/me/functions')).toBe('/me/functions');
  });

  it('never sends a sign-in on to another site', () => {
    expect(returnPath('https://evil.example/steal')).toBe('/me');
    expect(returnPath('//evil.example')).toBe('/me');
    expect(returnPath('/\\evil.example')).toBe('/me');
    expect(returnPath('javascript:alert(1)')).toBe('/me');
  });

  it('refuses what a browser strips before it reads the address (decision 1063)', () => {
    expect(returnPath('/\t/evil.example')).toBe('/me');
    expect(returnPath('/\n/evil.example')).toBe('/me');
    expect(returnPath('/ /evil.example')).toBe('/me');
    expect(returnPath('/e/\u0000x')).toBe('/me');
    expect(returnPath('/e/riverside?ref=email#tickets')).toBe('/e/riverside?ref=email#tickets');
  });

  it('opens `/me` when nothing asked', () => {
    expect(returnPath(null)).toBe('/me');
    expect(returnPath('')).toBe('/me');
  });
});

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
