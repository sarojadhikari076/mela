import { describe, expect, it } from 'vitest';

import { notificationGroupsFor } from './notification-groups';

describe('the notifications each person is offered (decision 846)', () => {
  it('gives an owner every switch, and says what is always sent', () => {
    expect(notificationGroupsFor(['owner'])).toEqual([
      { id: 'eventDay', kinds: ['URGENT_ISSUE'], alwaysSent: [] },
      { id: 'events', kinds: ['PUBLISH_FAILED'], alwaysSent: [] },
      { id: 'money', kinds: ['REFUNDS_OWED', 'PAYOUT_SENT'], alwaysSent: ['payoutProblems'] },
      { id: 'account', kinds: [], alwaysSent: ['access', 'security'] },
    ]);
  });

  it('gives finance the money it is sent, and no event switches', () => {
    expect(notificationGroupsFor(['finance']).map(({ id }) => id)).toEqual(['money', 'account']);
  });

  it('gives an event manager the event emails, and nothing about payouts', () => {
    const groups = notificationGroupsFor(['event_manager']);

    expect(groups.map(({ id }) => id)).toEqual(['eventDay', 'events', 'account']);
  });

  it('adds up the roles someone holds in different organisations', () => {
    expect(notificationGroupsFor(['door_staff', 'admin']).find(({ id }) => id === 'money')).toEqual(
      { id: 'money', kinds: ['REFUNDS_OWED'], alwaysSent: [] },
    );
  });

  it('leaves door staff only what is always sent', () => {
    expect(notificationGroupsFor(['door_staff'])).toEqual([
      { id: 'account', kinds: [], alwaysSent: ['access', 'security'] },
    ]);
  });
});
