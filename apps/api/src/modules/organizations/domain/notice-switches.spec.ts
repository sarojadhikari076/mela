import { describe, expect, it } from 'vitest';

import { switchFor } from './notice-switches.js';

describe('the switch that can stop a team notice (decision 846)', () => {
  it.each(['URGENT_ISSUE', 'PUBLISH_FAILED', 'REFUNDS_OWED'])('lets %s be switched off', (kind) => {
    expect(switchFor({ kind })).toBe(kind);
  });

  it('lets a payout on its way or paid be switched off', () => {
    expect(switchFor({ kind: 'PAYOUT_UPDATED', status: 'PAID' })).toBe('PAYOUT_SENT');
    expect(switchFor({ kind: 'PAYOUT_UPDATED', status: 'APPROVED' })).toBe('PAYOUT_SENT');
  });

  it('always sends money someone has to act on', () => {
    expect(switchFor({ kind: 'PAYOUT_UPDATED', status: 'FAILED' })).toBeNull();
    expect(switchFor({ kind: 'PAYOUT_UPDATED', status: 'CANCELLED' })).toBeNull();
    expect(switchFor({ kind: 'PAYOUTS_CHANGED' })).toBeNull();
    expect(switchFor({ kind: 'PAYOUT_CHECK_DECIDED' })).toBeNull();
  });
});
