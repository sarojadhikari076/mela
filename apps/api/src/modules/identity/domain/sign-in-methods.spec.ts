import { describe, expect, it } from 'vitest';

import { isStandInAddress } from './sign-in-methods.js';

describe('stand-in addresses', () => {
  it('knows the stand-in addresses of mobiles and erased buyers', () => {
    expect(isStandInAddress(' 9779841000001@phone.INVALID ')).toBe(true);
    expect(isStandInAddress('asha@example.com')).toBe(false);
    expect(isStandInAddress(undefined)).toBe(false);
  });
});
