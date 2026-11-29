import { describe, expect, it } from '@jest/globals';
import type { CurrentUser } from '@mela/contracts';

import { hasRoleNeedingTwoStep, mustPassTwoStepNow } from './two-step';

type Person = Pick<CurrentUser, 'twoFactor' | 'memberships' | 'platformRole'>;

/** Someone with one role, as a code made their session, with the authenticator set up or not. */
function person(role: 'owner' | 'finance' | 'door' | null, twoFactor: Person['twoFactor']): Person {
  return {
    twoFactor,
    platformRole: null,
    memberships: role === null ? [] : [{ role } as Person['memberships'][number]],
  };
}

const ENFORCED = { enabled: true, enforced: true, passed: false };

describe('when two-step is asked for (ADR 0015)', () => {
  it('asks at once of a code session whose role needs it and has an authenticator', () => {
    expect(mustPassTwoStepNow(person('owner', ENFORCED))).toBe(true);
    expect(mustPassTwoStepNow(person('finance', ENFORCED))).toBe(true);
  });

  it('waits for the API’s refusal where there is no authenticator to ask for yet', () => {
    expect(mustPassTwoStepNow(person('owner', { ...ENFORCED, enabled: false }))).toBe(false);
  });

  it('asks nothing of a session that has passed, a role that needs none, or a machine without it', () => {
    expect(mustPassTwoStepNow(person('owner', { ...ENFORCED, passed: true }))).toBe(false);
    expect(mustPassTwoStepNow(person('door', ENFORCED))).toBe(false);
    expect(mustPassTwoStepNow(person('owner', { ...ENFORCED, enforced: false }))).toBe(false);
    expect(mustPassTwoStepNow(person(null, ENFORCED))).toBe(false);
  });

  it('asks Mela’s staff, whatever their organisations', () => {
    expect(mustPassTwoStepNow({ ...person(null, ENFORCED), platformRole: 'SUPPORT' })).toBe(true);
  });

  it('says a role needs it for turning it off, passed or not', () => {
    expect(hasRoleNeedingTwoStep(person('owner', { ...ENFORCED, passed: true }))).toBe(true);
    expect(hasRoleNeedingTwoStep(person('door', ENFORCED))).toBe(false);
    expect(hasRoleNeedingTwoStep({ ...person(null, ENFORCED), platformRole: 'ADMIN' })).toBe(true);
  });
});
