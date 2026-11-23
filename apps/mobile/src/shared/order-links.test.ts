import { describe, expect, it } from '@jest/globals';
import type { OrderTickets } from '@mela/contracts';

import { calendarEntry, mapsUrl, placeOf, ticketsLink } from './order-links';

const WEB = 'https://melatickets.com';

const order = {
  code: 'ML-3RBK8B',
  eventName: 'Riverside Festival 2027',
  startsAt: '2027-07-02T15:00:00.000Z',
  endsAt: '2027-07-04T21:00:00.000Z',
  timezone: 'Europe/London',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
} satisfies Partial<OrderTickets>;

describe('what an order hands to the phone’s other apps', () => {
  it('names the place as it’s read aloud, leaving out what the venue has none of', () => {
    expect(placeOf(order)).toBe('Riverside Park, 1 River Road, Bristol');
    expect(placeOf({ ...order, venueAddress: '' })).toBe('Riverside Park, Bristol');
  });

  it('asks the phone’s own maps for directions', () => {
    expect(mapsUrl('Riverside Park, Bristol', 'ios')).toBe(
      'https://maps.apple.com/?q=Riverside%20Park%2C%20Bristol',
    );
    expect(mapsUrl('Riverside Park, Bristol', 'android')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Riverside%20Park%2C%20Bristol',
    );
  });

  it('shares the tickets with their token in the fragment, which no server is sent', () => {
    const link = new URL(ticketsLink('ML-3RBK8B', 'abc.def', WEB));

    expect(link.pathname).toBe('/orders/ML-3RBK8B');
    expect(link.search).toBe('');
    expect(link.hash).toBe('#abc.def');
  });

  it('never puts the tickets’ own link in the calendar, which is synced and shared', () => {
    const entry = calendarEntry(order, 'Your tickets are order ML-3RBK8B.', WEB);

    expect(entry).toEqual({
      title: 'Riverside Festival 2027',
      startDate: new Date('2027-07-02T15:00:00.000Z'),
      endDate: new Date('2027-07-04T21:00:00.000Z'),
      timeZone: 'Europe/London',
      location: 'Riverside Park, 1 River Road, Bristol',
      notes: 'Your tickets are order ML-3RBK8B.',
      url: `${WEB}/find-tickets`,
    });
  });
});
