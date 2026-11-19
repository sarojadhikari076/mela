import { describe, expect, it } from 'vitest';

import { needsPlatformTwoFactor } from './session.js';

const ENFORCED = { enabled: false, enforced: true };

describe('whether the console waits for a second step', () => {
  it('does for staff who sign in with a password and have none', () => {
    expect(needsPlatformTwoFactor({ hasPassword: true, twoFactor: ENFORCED })).toBe(true);
  });

  it('does not once they have one', () => {
    expect(
      needsPlatformTwoFactor({ hasPassword: true, twoFactor: { ...ENFORCED, enabled: true } }),
    ).toBe(false);
  });

  it('does not for Google or Apple sign-ins, which the provider checks', () => {
    expect(needsPlatformTwoFactor({ hasPassword: false, twoFactor: ENFORCED })).toBe(false);
  });

  it('does not where the machine turns it off, as local ones do', () => {
    expect(
      needsPlatformTwoFactor({ hasPassword: true, twoFactor: { ...ENFORCED, enforced: false } }),
    ).toBe(false);
  });
});
