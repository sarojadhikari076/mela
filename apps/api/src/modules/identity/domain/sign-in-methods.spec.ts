import { describe, expect, it } from 'vitest';

import { canSetFirstPassword, hasLastingSignIn, isStandInAddress } from './sign-in-methods.js';

const codeOnly = { password: false, providers: [], email: 'asha@example.com' } as const;

describe('sign-in methods (decision 1058)', () => {
  it('counts a password, Google or Apple as a lasting way in, and a code alone as none', () => {
    expect(hasLastingSignIn(codeOnly)).toBe(false);
    expect(hasLastingSignIn({ ...codeOnly, password: true })).toBe(true);
    expect(hasLastingSignIn({ ...codeOnly, providers: ['google'] })).toBe(true);
    expect(hasLastingSignIn({ ...codeOnly, providers: ['apple'] })).toBe(true);
  });

  it('offers a first password only to an account with a real address and none yet', () => {
    expect(canSetFirstPassword(codeOnly)).toBe(true);
    expect(canSetFirstPassword({ ...codeOnly, password: true })).toBe(false);
    expect(canSetFirstPassword({ ...codeOnly, email: '9779841000001@phone.invalid' })).toBe(false);
  });

  it('knows the stand-in addresses of mobiles and erased buyers', () => {
    expect(isStandInAddress(' 9779841000001@phone.INVALID ')).toBe(true);
    expect(isStandInAddress('asha@example.com')).toBe(false);
    expect(isStandInAddress(undefined)).toBe(false);
  });
});
