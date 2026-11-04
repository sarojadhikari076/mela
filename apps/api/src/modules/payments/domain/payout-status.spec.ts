import { describe, expect, it } from 'vitest';

import { payoutStatus } from './payout-status.js';

describe('payout status', () => {
  it.each([
    [null, 'NOT_CONNECTED'],
    [{ chargesEnabled: false, payoutsEnabled: false, detailsDue: true }, 'ACTION_NEEDED'],
    [{ chargesEnabled: false, payoutsEnabled: false, detailsDue: false }, 'IN_REVIEW'],
    [{ chargesEnabled: true, payoutsEnabled: false, detailsDue: false }, 'IN_REVIEW'],
    [{ chargesEnabled: false, payoutsEnabled: true, detailsDue: true }, 'ACTION_NEEDED'],
    [{ chargesEnabled: true, payoutsEnabled: true, detailsDue: false }, 'ACTIVE'],
    [{ chargesEnabled: true, payoutsEnabled: true, detailsDue: true }, 'ACTIVE'],
    [
      {
        chargesEnabled: true,
        payoutsEnabled: true,
        detailsDue: false,
        disconnectedAt: new Date(0),
      },
      'DISCONNECTED',
    ],
    [
      { chargesEnabled: true, payoutsEnabled: true, detailsDue: false, disconnectedAt: null },
      'ACTIVE',
    ],
  ])('reads %j as %s', (state, status) => {
    expect(payoutStatus(state)).toBe(status);
  });
});
