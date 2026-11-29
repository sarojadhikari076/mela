import { describe, expect, it } from 'vitest';

import type { Membership } from './organization.js';
import { activeMembership, needsPlatformTwoFactor, needsTwoFactor } from './session.js';

const ENFORCED = { enabled: false, enforced: true, passed: false };

describe('whether the console waits for a second step (ADR 0015)', () => {
  it('does for a code session that hasn’t passed two-step', () => {
    expect(needsPlatformTwoFactor({ twoFactor: ENFORCED })).toBe(true);
    expect(needsPlatformTwoFactor({ twoFactor: { ...ENFORCED, enabled: true } })).toBe(true);
  });

  it('does not once the session has passed it, or for Google and Apple, which pass as they are', () => {
    expect(needsPlatformTwoFactor({ twoFactor: { ...ENFORCED, passed: true } })).toBe(false);
  });

  it('does not where the machine turns it off, as local ones do', () => {
    expect(needsPlatformTwoFactor({ twoFactor: { ...ENFORCED, enforced: false } })).toBe(false);
  });
});

describe('whether an organisation’s protected work waits for a second step', () => {
  it('does for owners, admins and finance only', () => {
    expect(needsTwoFactor({ twoFactor: ENFORCED }, 'owner')).toBe(true);
    expect(needsTwoFactor({ twoFactor: ENFORCED }, 'finance')).toBe(true);
    expect(needsTwoFactor({ twoFactor: ENFORCED }, 'event_manager')).toBe(false);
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
