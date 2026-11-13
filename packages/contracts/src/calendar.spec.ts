import { describe, expect, it } from 'vitest';

import { googleCalendarUrl, toIcs, type CalendarEvent } from './calendar.js';

const event: CalendarEvent = {
  id: 'ML-ABC123',
  title: 'Riverside, by the river; day one',
  startsAt: '2027-07-02T15:00:00.000Z',
  endsAt: '2027-07-04T21:00:00.000Z',
  location: 'Riverside Park, Bristol',
  description: 'Line one\nLine two',
  url: 'https://example.com/orders/ML-ABC123',
};

describe('toIcs', () => {
  it('writes times in UTC, with its own syntax escaped', () => {
    const ics = toIcs(event);

    expect(ics).toContain('DTSTART:20270702T150000Z');
    expect(ics).toContain('SUMMARY:Riverside\\, by the river\\; day one');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
    expect(ics).toContain('UID:ML-ABC123@mela');
  });

  it('folds long lines, as calendars expect', () => {
    const ics = toIcs({ ...event, description: 'x'.repeat(200) });

    expect(ics.split('\r\n').every((line) => line.length <= 75)).toBe(true);
    expect(ics).toContain('\r\n x');
  });

  const octets = (text: string) => new TextEncoder().encode(text).length;

  /** Unfolding is what a calendar does: remove each line break that is followed by one space. */
  const unfold = (ics: string) => ics.replaceAll('\r\n ', '');

  it.each([
    ['an emoji, whose surrogate pair is two UTF-16 units', '🎉'],
    ['Devanagari, three octets a letter', 'नमस्ते'],
    ['accents, two octets', 'é'],
    ['plain text', 'x'],
  ])('never splits %s, wherever the fold lands', (_label, unit) => {
    // Every offset in turn puts the unit across each possible column, 74 and 75 included.
    for (let lead = 0; lead < 12; lead += 1) {
      const description = `${'a'.repeat(lead + 40)}${unit.repeat(60)}`;
      const ics = toIcs({ ...event, description });
      const lines = ics.split('\r\n');

      expect(lines.every((line) => octets(line) <= 75)).toBe(true);
      expect(() => encodeURIComponent(ics)).not.toThrow();
      expect(unfold(ics)).toContain(`DESCRIPTION:${description}`);
    }
  });

  it('counts the space that starts a continuation towards its 75', () => {
    const lines = toIcs({ ...event, description: 'y'.repeat(300) }).split('\r\n');

    expect(lines.filter((line) => line.startsWith(' ')).every((line) => octets(line) <= 75)).toBe(
      true,
    );
  });

  it('stamps the file with when it was made, not when the event starts', () => {
    const ics = toIcs(event, new Date('2026-11-12T09:30:15.000Z'));

    expect(ics).toContain('DTSTAMP:20261112T093015Z');
    expect(ics).toContain('DTSTART:20270702T150000Z');
  });

  it('stamps the present when no time is given', () => {
    const before = Date.now();
    const stamp = /DTSTAMP:(\d{8}T\d{6})Z/.exec(toIcs(event))?.[1] ?? '';
    const made = Date.parse(
      `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(9, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13, 15)}Z`,
    );

    expect(Math.abs(made - before)).toBeLessThan(5_000);
  });
});

describe('googleCalendarUrl', () => {
  it('carries the dates and place', () => {
    const url = new URL(googleCalendarUrl(event));

    expect(url.searchParams.get('dates')).toBe('20270702T150000Z/20270704T210000Z');
    expect(url.searchParams.get('location')).toBe('Riverside Park, Bristol');
  });
});
