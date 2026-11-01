import { describe, expect, it } from 'vitest';

import { googleCalendarUrl, toIcs, type CalendarEvent } from './calendar.js';

const event: CalendarEvent = {
  id: 'TP-ABC123',
  title: 'Riverside, by the river; day one',
  startsAt: '2027-07-02T15:00:00.000Z',
  endsAt: '2027-07-04T21:00:00.000Z',
  location: 'Riverside Park, Bristol',
  description: 'Line one\nLine two',
  url: 'https://example.com/orders/TP-ABC123',
};

describe('toIcs', () => {
  it('writes times in UTC, with its own syntax escaped', () => {
    const ics = toIcs(event);

    expect(ics).toContain('DTSTART:20270702T150000Z');
    expect(ics).toContain('SUMMARY:Riverside\\, by the river\\; day one');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
    expect(ics).toContain('UID:TP-ABC123@ticketpulse');
  });

  it('folds long lines, as calendars expect', () => {
    const ics = toIcs({ ...event, description: 'x'.repeat(200) });

    expect(ics.split('\r\n').every((line) => line.length <= 75)).toBe(true);
    expect(ics).toContain('\r\n x');
  });
});

describe('googleCalendarUrl', () => {
  it('carries the dates and place', () => {
    const url = new URL(googleCalendarUrl(event));

    expect(url.searchParams.get('dates')).toBe('20270702T150000Z/20270704T210000Z');
    expect(url.searchParams.get('location')).toBe('Riverside Park, Bristol');
  });
});
