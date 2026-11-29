import { describe, expect, it } from 'vitest';

import { invitationChannel } from './invitation-channel.js';

const MOBILE = '+9779841234567';
const ADDRESS = 'rai@example.com';
const AT_HOME = { reachesAnAccount: false, texts: false };
const AT_A_PALACE = { reachesAnAccount: false, texts: true };

describe('how a household is sent its invitation (ADR 0015)', () => {
  it('is to the Mela account that proved its mobile or address, before anything else', () => {
    expect(
      invitationChannel(
        { phone: MOBILE, email: ADDRESS },
        { ...AT_A_PALACE, reachesAnAccount: true },
      ),
    ).toBe('APP');
  });

  it('is by email to an address no account has, ahead of a text', () => {
    expect(invitationChannel({ phone: MOBILE, email: ADDRESS }, AT_A_PALACE)).toBe('EMAIL');
    expect(invitationChannel({ phone: null, email: ADDRESS }, AT_HOME)).toBe('EMAIL');
  });

  it('is a text to a mobile alone only where the function’s organisation texts', () => {
    expect(invitationChannel({ phone: MOBILE, email: null }, AT_A_PALACE)).toBe('SMS');
    expect(invitationChannel({ phone: MOBILE, email: null }, AT_HOME)).toBeNull();
  });

  it('has no way to a household with neither', () => {
    expect(invitationChannel({ phone: null, email: null }, AT_A_PALACE)).toBeNull();
  });
});
