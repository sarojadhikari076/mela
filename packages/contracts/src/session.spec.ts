import { describe, expect, it } from 'vitest';

import type { Membership } from './organization.js';
import { activeMembership, needsPlatformTwoFactor } from './session.js';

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

describe('the organisation someone is working in', () => {
  const dhun = { id: '019a0000-0000-7000-8000-000000000001', name: 'Dhun Live' } as Membership;
  const utsav = { id: '019a0000-0000-7000-8000-000000000002', name: 'Utsav' } as Membership;
  const memberships = [dhun, utsav];

  it("is the session's choice", () => {
    expect(activeMembership({ viewing: null, activeOrganizationId: utsav.id, memberships })).toBe(
      utsav,
    );
  });

  it('is the first they belong to before they choose, as on a first sign-in', () => {
    expect(activeMembership({ viewing: null, activeOrganizationId: null, memberships })).toBe(dhun);
  });

  it('is the first again once the choice stops being one of theirs', () => {
    const gone = '019a0000-0000-7000-8000-0000000000ff';

    expect(activeMembership({ viewing: null, activeOrganizationId: gone, memberships })).toBe(dhun);
  });

  it('is the one Mela staff are viewing, over their own', () => {
    const viewing = { membership: utsav, expiresAt: '2026-11-20T12:00:00.000Z' };

    expect(activeMembership({ viewing, activeOrganizationId: dhun.id, memberships })).toBe(utsav);
  });

  it('is none for someone on no team', () => {
    expect(activeMembership({ viewing: null, activeOrganizationId: null, memberships: [] })).toBe(
      null,
    );
  });
});
