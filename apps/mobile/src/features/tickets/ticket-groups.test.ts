import { describe, expect, it } from '@jest/globals';

import { groupOrders, type AccountOrder } from './ticket-groups';

const order = (code: string, startsAt: string | null): AccountOrder => ({
  code,
  status: 'PAID',
  eventName: code,
  startsAt,
  timezone: 'Asia/Kathmandu',
  venueName: 'Jhamsikhel Music Hall',
  city: 'Lalitpur',
  token: `token-${code}`,
});

const NOW = new Date('2026-11-23T12:00:00Z').getTime();

describe('a buyer’s tickets, as the Tickets tab reads them', () => {
  it('puts what’s coming up first, soonest first, and what’s past after, latest first', () => {
    const { upcoming, past } = groupOrders(
      [
        order('later', '2027-03-20T13:00:00Z'),
        order('long-ago', '2026-01-10T13:00:00Z'),
        order('soon', '2026-11-28T13:00:00Z'),
        order('last-month', '2026-10-17T13:00:00Z'),
      ],
      NOW,
    );

    expect(upcoming.map(({ code }) => code)).toEqual(['soon', 'later']);
    expect(past.map(({ code }) => code)).toEqual(['last-month', 'long-ago']);
  });

  it('keeps tonight’s event coming up through its evening, and one with no date yet', () => {
    const { upcoming } = groupOrders(
      [order('started-an-hour-ago', '2026-11-23T11:00:00Z'), order('undated', null)],
      NOW,
    );

    expect(upcoming.map(({ code }) => code)).toEqual(['started-an-hour-ago', 'undated']);
  });
});
