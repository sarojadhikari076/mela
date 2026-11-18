import { describe, expect, it } from 'vitest';

import { dropsTickets, settingChanges, type OrganizationSettings } from './setting-changes.js';

const RIVERSIDE: OrganizationSettings = {
  name: 'Riverside Events',
  brandColor: 'RED',
  currency: 'GBP',
  offers: 'TICKETS',
  country: 'GB',
  timeZone: 'Europe/London',
  supportEmail: '',
  supportPhone: '',
};

describe('the settings an audit entry records', () => {
  it('records each setting that moved, by the words a person reads', () => {
    const after = { ...RIVERSIDE, brandColor: 'TEAL' as const, offers: 'BOTH' as const };

    expect(settingChanges({ brandColor: 'TEAL', offers: 'BOTH' }, RIVERSIDE, after)).toEqual([
      {
        action: 'ORGANIZATION_BRAND_CHANGED',
        before: { brandColor: 'Red' },
        after: { brandColor: 'Teal' },
      },
      {
        action: 'ORGANIZATION_OFFERS_CHANGED',
        before: { offers: 'TICKETS' },
        after: { offers: 'BOTH' },
      },
    ]);
  });

  it('records nothing for a setting saved at the value it had', () => {
    expect(
      settingChanges({ name: 'Riverside Events', currency: 'GBP' }, RIVERSIDE, RIVERSIDE),
    ).toEqual([]);
  });
});

describe('switching tickets off', () => {
  it.each([
    ['TICKETS', 'VENUE', true],
    ['BOTH', 'VENUE', true],
    ['TICKETS', 'BOTH', false],
    ['VENUE', 'TICKETS', false],
    ['VENUE', 'VENUE', false],
  ] as const)('from %s to %s is %s', (from, to, drops) => {
    expect(dropsTickets({ offers: to }, { ...RIVERSIDE, offers: from })).toBe(drops);
  });

  it('is never a change that leaves what is offered alone', () => {
    expect(dropsTickets({ name: 'Riverside' }, RIVERSIDE)).toBe(false);
  });
});
