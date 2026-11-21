import { describe, expect, it } from '@jest/globals';
import type { Membership } from '@mela/contracts';

import { canSell } from './can-sell';

const member = (role: Membership['role'], boxOffice: boolean) =>
  ({ role, features: { boxOffice } }) as unknown as Membership;

describe('who sells at the box office (decision 457)', () => {
  it('lets a seller, door staff and the organiser sell where Mela has the box office on', () => {
    expect(canSell(member('seller', true))).toBe(true);
    expect(canSell(member('door_staff', true))).toBe(true);
    expect(canSell(member('owner', true))).toBe(true);
  });

  it('keeps it from finance, and from everyone where it is off', () => {
    expect(canSell(member('finance', true))).toBe(false);
    expect(canSell(member('owner', false))).toBe(false);
    expect(canSell(null)).toBe(false);
  });
});
